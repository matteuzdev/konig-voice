import type { CF_KVNamespace, CF_Queue, CF_R2Bucket, CloudflareEnv, QueueJobMessage } from '../env';
import {
  computeJobActionResult,
  validateAudioUploadMeta,
  type JobAction,
} from '../../shared/studioLogic';
import type {
  AuthSessionResponse,
  DashboardSummary,
  JobPriority,
  ModuleId,
  StudioJob,
  StudioProject,
  StudioUser,
  TranscriptionSegment,
  VoiceConsentRecord,
  VoiceProfile,
} from '../../shared/types';
import { chatterboxAdapter } from '../adapters/chatterboxAdapter';
import {
  createInMemoryKVNamespace,
  createKVGateAuthProvider,
  hasRoleAccess,
  hashPassword,
  verifyPassword,
} from '../adapters/gateAuth';
import {
  buildSafeR2Key,
  createInMemoryR2Bucket,
  signR2Action,
  verifyR2Signature,
} from '../adapters/r2Storage';
import { DEMO_WORKSPACE_ID } from '../data/demoSeed';
import {
  createD1StudioRepository,
  createMemoryStudioRepository,
  type StudioRepository,
} from '../repository/studioRepository';

/**
 * KONIG Voice — Bravo Labs
 * Roteador HTTP em Web Standard Fetch API (Request -> Response).
 * Roda nativamente em Cloudflare Pages Functions / Workers e no Preview do AI Studio via `server.ts`.
 */

export interface RuntimeContext {
  repo: StudioRepository;
  kv: CF_KVNamespace;
  r2: CF_R2Bucket;
  queue: CF_Queue<QueueJobMessage>;
  mode: 'cloudflare_edge' | 'preview_memory_bridge';
}

export function createPreviewRuntimeContext(): RuntimeContext {
  const queueMessages: QueueJobMessage[] = [];
  return {
    repo: createMemoryStudioRepository(),
    kv: createInMemoryKVNamespace(),
    r2: createInMemoryR2Bucket(),
    queue: {
      async send(msg) {
        queueMessages.push(msg);
      },
    },
    mode: 'preview_memory_bridge',
  };
}

export function createCloudflareRuntimeContext(env: CloudflareEnv): RuntimeContext {
  if (!env.DB || !env.SESSION_KV || !env.AUDIO_BUCKET) {
    throw new Error(
      'Bindings Cloudflare obrigatórios ausentes (DB, SESSION_KV, AUDIO_BUCKET). Verifique wrangler.toml.'
    );
  }
  const queue: CF_Queue<QueueJobMessage> = env.VOICE_JOBS_QUEUE || {
    async send() {
      // Fallback seguro quando o binding opcional de fila ainda não foi vinculado no Pages preview.
    },
  };
  return {
    repo: createD1StudioRepository(env.DB),
    kv: env.SESSION_KV,
    r2: env.AUDIO_BUCKET,
    queue,
    mode: 'cloudflare_edge',
  };
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function errorResponse(message: string, status = 400, code = 'BAD_REQUEST'): Response {
  return jsonResponse({ error: message, code }, status);
}

async function readJsonBody<T extends Record<string, unknown>>(request: Request): Promise<T | null> {
  try {
    const body = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
    return body as T;
  } catch {
    return null;
  }
}

function makeId(prefix: string): string {
  const random = crypto.getRandomValues(new Uint8Array(6));
  const hex = Array.from(random)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `${prefix}_${Date.now().toString(36)}_${hex}`;
}

// Rate-limit simples no KV (Sova/ASVS): máx. 10 tentativas de acesso por
// IP+e-mail a cada 15 min. Sem segredo novo; usa o SESSION_KV existente.
const GATE_RATE_LIMIT_MAX = 10;
const GATE_RATE_LIMIT_WINDOW_SECONDS = 15 * 60;

async function gateRateLimited(
  kv: CF_KVNamespace,
  request: Request,
  scope: string,
  identity: string
): Promise<boolean> {
  const ip = request.headers.get('cf-connecting-ip') || 'preview';
  const key = `ratelimit:gate:${scope}:${ip}:${identity.toLowerCase()}`;
  try {
    const current = Number((await kv.get(key)) || '0');
    if (current >= GATE_RATE_LIMIT_MAX) return true;
    await kv.put(key, String(current + 1), {
      expirationTtl: GATE_RATE_LIMIT_WINDOW_SECONDS,
    });
  } catch {
    // KV indisponível não pode trancar o login humano; segue sem limitar.
  }
  return false;
}

export async function handleApiRequest(
  request: Request,
  env: CloudflareEnv,
  runtime: RuntimeContext
): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const method = request.method.toUpperCase();
  const gateAuth = createKVGateAuthProvider(runtime.kv, env);
  const chatterboxConfigured = chatterboxAdapter.isConfigured(env);

  // --------------------------------------------------------------------------
  // 1. Rotas Públicas (Health, Gate Status, Login, Convite, Demo, Consulta, R2 Assinado)
  // --------------------------------------------------------------------------
  if (method === 'GET' && path === '/api/health') {
    const engineHealth = await chatterboxAdapter.healthCheck(env);
    return jsonResponse({
      status: 'ok',
      service: 'KONIG Voice — Bravo Labs',
      runtimeMode: runtime.mode,
      repositoryMode: runtime.repo.mode,
      gateProvider: env.GATE_AUTH_PROVIDER || 'local_d1_kv',
      chatterbox: engineHealth,
    });
  }

  if (method === 'GET' && path === '/api/gate/status') {
    const adminCount = await runtime.repo.countAdmins();
    const envPasscodeConfigured = Boolean(env.ADMIN_BOOTSTRAP_PASSCODE?.trim());
    return jsonResponse({
      // Sem cadastro público de admin, nunca. 'passcode' = dono definiu
      // código via secret e ainda não há admin (bootstrap controlado);
      // 'locked' = sem admin e sem código: ninguém cria admin pela tela;
      // 'done' = já existe conta, é só entrar.
      bootstrapRequired: adminCount === 0 && envPasscodeConfigured,
      bootstrapMode:
        adminCount > 0 ? 'done' : envPasscodeConfigured ? 'passcode' : 'locked',
      gateProvider: env.GATE_AUTH_PROVIDER || 'local_d1_kv',
      runtimeMode: runtime.mode,
      chatterboxConfigured,
    });
  }

  // Bootstrap CONTROLADO do 1º admin: só com o código do dono, definido
  // fora do código via secret (wrangler secret put ADMIN_BOOTSTRAP_PASSCODE).
  // Sem código configurado ou com admin existente: fechado. Cadastro
  // público de admin não existe neste sistema.
  if (method === 'POST' && path === '/api/gate/bootstrap-admin') {
    const envPasscode = env.ADMIN_BOOTSTRAP_PASSCODE?.trim();
    const adminCount = await runtime.repo.countAdmins();
    if (!envPasscode || adminCount > 0) {
      return errorResponse(
        'Criação de administrador fechada. Admin só pelo dono do sistema ou por convite de um administrador.',
        403,
        'BOOTSTRAP_LOCKED'
      );
    }

    const body = await readJsonBody<{
      name?: string;
      email?: string;
      password?: string;
      adminCode?: string;
      responsibleUseAccepted?: boolean;
    }>(request);

    if (await gateRateLimited(runtime.kv, request, 'bootstrap', 'admin')) {
      return errorResponse(
        'Muitas tentativas de acesso. Aguarde alguns minutos e tente de novo.',
        429,
        'RATE_LIMITED'
      );
    }
    if (!body?.adminCode || body.adminCode.trim() !== envPasscode) {
      return errorResponse('Código de administrador inválido.', 403, 'ADMIN_CODE_INVALID');
    }

    if (!body?.responsibleUseAccepted) {
      return errorResponse('É obrigatório aceitar os termos de uso responsável da voz.', 400);
    }
    const email = String(body.email || '').trim().toLowerCase();
    const name = String(body.name || '').trim();
    const password = String(body.password || '');
    if (!email.includes('@') || name.length < 2 || password.length < 8) {
      return errorResponse('Informe nome, e-mail válido e senha com pelo menos 8 caracteres.', 400);
    }

    const passwordHash = await hashPassword(password);
    const userId = makeId('usr');
    await runtime.repo.createUser({
      id: userId,
      email,
      name,
      passwordHash,
      role: 'admin',
      workspaceId: DEMO_WORKSPACE_ID,
      workspaceName: 'Estúdio KONIG Voice — Bravo Labs',
      licenseType: 'comercial',
      status: 'active',
      createdAt: new Date().toISOString(),
    });

    const user: StudioUser = {
      id: userId,
      email,
      name,
      role: 'admin',
      workspaceId: DEMO_WORKSPACE_ID,
      workspaceName: 'Estúdio KONIG Voice — Bravo Labs',
      licenseType: 'comercial',
      isDemoSession: false,
    };
    const session = await gateAuth.createSession(user);
    const credits = await runtime.repo.getCreditSummary(user.workspaceId);
    const payload: AuthSessionResponse = {
      token: session.token,
      expiresAt: session.expiresAt,
      user,
      credits,
    };
    return jsonResponse(payload, 201);
  }

  if (method === 'POST' && path === '/api/gate/login') {
    const body = await readJsonBody<{
      email?: string;
      password?: string;
      adminCode?: string;
      responsibleUseAccepted?: boolean;
    }>(request);

    if (!body?.responsibleUseAccepted) {
      return errorResponse('Confirme o aceite de uso responsável da voz para prosseguir.', 400);
    }
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const adminCode = String(body.adminCode || '').trim();
    if (!email || (!password && !adminCode)) {
      return errorResponse('Informe e-mail e senha cadastrados.', 400);
    }
    if (await gateRateLimited(runtime.kv, request, 'login', email)) {
      return errorResponse(
        'Muitas tentativas de acesso. Aguarde alguns minutos e tente de novo.',
        429,
        'RATE_LIMITED'
      );
    }

    // Código de administrador: campo claro na tela, valor só via secret
    // (wrangler secret put ADMIN_BOOTSTRAP_PASSCODE). Compat: aceitar o
    // código também no campo senha, como antes do upgrade.
    const envPasscode = env.ADMIN_BOOTSTRAP_PASSCODE?.trim();
    if (envPasscode && (adminCode === envPasscode || password === envPasscode)) {
      const user: StudioUser = {
        id: 'usr_env_admin',
        email,
        name: 'Administrador KONIG',
        role: 'admin',
        workspaceId: DEMO_WORKSPACE_ID,
        workspaceName: 'Estúdio KONIG Voice — Bravo Labs',
        licenseType: 'comercial',
        isDemoSession: false,
      };
      const session = await gateAuth.createSession(user);
      const credits = await runtime.repo.getCreditSummary(user.workspaceId);
      return jsonResponse({ token: session.token, expiresAt: session.expiresAt, user, credits });
    }

    const existing = await runtime.repo.findUserByEmail(email);
    if (!existing || existing.status !== 'active') {
      return errorResponse('Credenciais inválidas ou conta sem acesso ativo.', 401, 'INVALID_CREDENTIALS');
    }
    const valid = await verifyPassword(password, existing.passwordHash);
    if (!valid) {
      return errorResponse('Credenciais inválidas ou conta sem acesso ativo.', 401, 'INVALID_CREDENTIALS');
    }

    const user: StudioUser = {
      id: existing.id,
      email: existing.email,
      name: existing.name,
      role: existing.role,
      workspaceId: existing.workspaceId,
      workspaceName: existing.workspaceName,
      licenseType: existing.licenseType,
      isDemoSession: false,
    };
    const session = await gateAuth.createSession(user);
    const credits = await runtime.repo.getCreditSummary(user.workspaceId);
    return jsonResponse({ token: session.token, expiresAt: session.expiresAt, user, credits });
  }

  if (method === 'POST' && path === '/api/gate/invite') {
    const body = await readJsonBody<{
      code?: string;
      name?: string;
      email?: string;
      password?: string;
      responsibleUseAccepted?: boolean;
    }>(request);

    if (!body?.responsibleUseAccepted) {
      return errorResponse('O aceite de uso responsável da voz é obrigatório para ativar o convite.', 400);
    }
    const code = String(body.code || '').trim().toUpperCase();
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!code) {
      return errorResponse('Informe um código de convite ou licença válido.', 400);
    }
    // Convite cria conta de verdade: depois a pessoa entra com e-mail+senha.
    if (name.length < 2 || !email.includes('@') || password.length < 8) {
      return errorResponse(
        'Informe nome, e-mail válido e crie uma senha com pelo menos 8 caracteres.',
        400
      );
    }
    if (await gateRateLimited(runtime.kv, request, 'invite', email)) {
      return errorResponse(
        'Muitas tentativas de acesso. Aguarde alguns minutos e tente de novo.',
        429,
        'RATE_LIMITED'
      );
    }
    const existingInviteUser = await runtime.repo.findUserByEmail(email);
    if (existingInviteUser) {
      return errorResponse(
        'Já existe uma conta com esse e-mail. Use a aba Entrar com sua senha.',
        409,
        'ACCOUNT_EXISTS'
      );
    }

    const invite = await runtime.repo.findInviteByCode(code);
    if (!invite || invite.status !== 'active') {
      return errorResponse('Código de convite não encontrado, expirado ou esgotado.', 404, 'INVITE_INVALID');
    }
    if (invite.expiresAt && new Date(invite.expiresAt).getTime() < Date.now()) {
      return errorResponse('Este código de convite expirou.', 410, 'INVITE_EXPIRED');
    }

    const inviteUserId = makeId('usr');
    await runtime.repo.createUser({
      id: inviteUserId,
      email,
      name,
      passwordHash: await hashPassword(password),
      role: invite.grantedRole,
      workspaceId: DEMO_WORKSPACE_ID,
      workspaceName: `Workspace ${invite.label}`,
      licenseType: invite.licenseType,
      status: 'active',
      createdAt: new Date().toISOString(),
    });
    await runtime.repo.incrementInviteUsage(invite.id);
    const user: StudioUser = {
      id: inviteUserId,
      email,
      name,
      role: invite.grantedRole,
      workspaceId: DEMO_WORKSPACE_ID,
      workspaceName: `Workspace ${invite.label}`,
      licenseType: invite.licenseType,
      isDemoSession: false,
    };
    const session = await gateAuth.createSession(user);
    const credits = await runtime.repo.getCreditSummary(user.workspaceId);
    return jsonResponse({
      token: session.token,
      expiresAt: session.expiresAt,
      user,
      credits,
      inviteLabel: invite.label,
    });
  }

  if (method === 'POST' && path === '/api/gate/demo') {
    const body = await readJsonBody<{ responsibleUseAccepted?: boolean }>(request);
    if (body && body.responsibleUseAccepted === false) {
      return errorResponse('Confirme o aceite de uso responsável da voz para abrir a demonstração.', 400);
    }
    const user: StudioUser = {
      id: 'usr_demo_operador',
      email: 'demo@example.com',
      name: 'Operador Demonstração',
      role: 'operador',
      workspaceId: DEMO_WORKSPACE_ID,
      workspaceName: 'Estúdio Demonstração — Bravo Labs',
      licenseType: 'comercial',
      isDemoSession: true,
    };
    const session = await gateAuth.createSession(user);
    const credits = await runtime.repo.getCreditSummary(user.workspaceId);
    return jsonResponse({ token: session.token, expiresAt: session.expiresAt, user, credits });
  }

  if (method === 'POST' && path === '/api/gate/access-request') {
    const body = await readJsonBody<{
      name?: string;
      email?: string;
      organization?: string;
      useCase?: string;
      responsibleUseAccepted?: boolean;
    }>(request);

    if (!body?.responsibleUseAccepted) {
      return errorResponse('Confirme a política de uso responsável da voz antes de enviar.', 400);
    }
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const organization = String(body.organization || '').trim();
    const useCase = String(body.useCase || '').trim();
    if (name.length < 2 || !email.includes('@') || useCase.length < 6) {
      return errorResponse('Preencha nome, e-mail válido e descrição do caso de uso.', 400);
    }

    const saved = await runtime.repo.createAccessRequest({
      id: makeId('req'),
      name,
      email,
      organization: organization || 'Não informado',
      useCase,
      responsibleUseAccepted: true,
      status: 'received',
      createdAt: new Date().toISOString(),
    });
    return jsonResponse({ request: saved, message: 'Solicitação registrada para avaliação sob consulta.' }, 201);
  }

  // Upload/Download assinado do Cloudflare R2 via HMAC-SHA256
  if ((method === 'PUT' || method === 'GET') && path === '/api/storage/object') {
    const r2Key = url.searchParams.get('key') || '';
    const exp = Number(url.searchParams.get('exp') || '0');
    const sig = url.searchParams.get('sig') || '';
    if (!r2Key || !sig || !r2Key.startsWith('workspaces/')) {
      return errorResponse('Assinatura ou chave R2 inválida.', 403, 'INVALID_SIGNATURE');
    }
    const ok = await verifyR2Signature(env, method, r2Key, exp, sig);
    if (!ok) {
      return errorResponse('URL assinada expirada ou inválida.', 403, 'EXPIRED_SIGNATURE');
    }

    if (method === 'PUT') {
      const contentType = request.headers.get('content-type') || 'audio/wav';
      const data = await request.arrayBuffer();
      await runtime.r2.put(r2Key, data, { httpMetadata: { contentType } });
      await runtime.repo.markAudioAssetUploaded(r2Key, data.byteLength);
      return jsonResponse({
        uploaded: true,
        r2Key,
        sizeBytes: data.byteLength,
        storageMode: runtime.mode === 'cloudflare_edge' ? 'cloudflare_r2' : 'preview_memory_r2',
      });
    }

    const obj = await runtime.r2.get(r2Key);
    if (!obj) {
      return errorResponse('Objeto não encontrado no bucket R2.', 404, 'NOT_FOUND');
    }
    const buf = await obj.arrayBuffer();
    return new Response(buf, {
      status: 200,
      headers: {
        'Content-Type': obj.httpMetadata?.contentType || 'application/octet-stream',
        'Cache-Control': 'private, max-age=300',
      },
    });
  }

  // --------------------------------------------------------------------------
  // 2. Barreira de Autenticação (Bearer Token validado em Cloudflare KV)
  // --------------------------------------------------------------------------
  const session = await gateAuth.verifyBearerToken(request.headers.get('authorization'));
  if (!session) {
    return errorResponse('Sessão ausente ou expirada. Faça acesso pelo Gate.', 401, 'UNAUTHORIZED');
  }
  const { user } = session;

  if (method === 'GET' && path === '/api/gate/me') {
    const credits = await runtime.repo.getCreditSummary(user.workspaceId);
    return jsonResponse({ user, credits, expiresAt: session.expiresAt });
  }

  if (method === 'POST' && path === '/api/gate/logout') {
    await gateAuth.revokeBearerToken(request.headers.get('authorization'));
    return jsonResponse({ loggedOut: true });
  }

  if (method === 'POST' && path === '/api/gate/invites') {
    if (!hasRoleAccess(user.role, ['admin'])) {
      return errorResponse('Somente administradores podem emitir códigos de convite/licença.', 403, 'FORBIDDEN');
    }
    const body = await readJsonBody<{
      code?: string;
      label?: string;
      licenseType?: 'pessoal' | 'comercial';
      grantedRole?: 'admin' | 'operador' | 'cliente';
      creditGrant?: number;
      maxUses?: number;
      expiresAt?: string | null;
    }>(request);

    const code = String(body?.code || '').trim().toUpperCase();
    if (code.length < 6) {
      return errorResponse('Defina um código de convite com pelo menos 6 caracteres.', 400);
    }
    const existing = await runtime.repo.findInviteByCode(code);
    if (existing) {
      return errorResponse('Já existe um convite cadastrado com este código.', 409, 'INVITE_EXISTS');
    }

    const invite = await runtime.repo.createInviteLicense({
      id: makeId('inv'),
      code,
      label: String(body?.label || 'Convite de Acesso').trim(),
      licenseType: body?.licenseType || 'comercial',
      grantedRole: body?.grantedRole || 'operador',
      creditGrant: Math.max(0, Number(body?.creditGrant ?? 5000)),
      maxUses: Math.max(1, Number(body?.maxUses ?? 1)),
      usedCount: 0,
      status: 'active',
      expiresAt: body?.expiresAt || null,
    });
    return jsonResponse({ invite }, 201);
  }

  // --------------------------------------------------------------------------
  // 3. Dashboard & Visão Geral
  // --------------------------------------------------------------------------
  if (method === 'GET' && path === '/api/dashboard') {
    const [credits, jobs, voices, projects] = await Promise.all([
      runtime.repo.getCreditSummary(user.workspaceId),
      runtime.repo.listJobs(user.workspaceId),
      runtime.repo.listVoices(user.workspaceId),
      runtime.repo.listProjects(user.workspaceId),
    ]);

    const summary: DashboardSummary = {
      credits,
      queueCounts: {
        total: jobs.length,
        queued: jobs.filter((j) => j.status === 'queued').length,
        processing: jobs.filter((j) => j.status === 'processing').length,
        awaitingIntegration: jobs.filter((j) => j.status === 'awaiting_integration').length,
        done: jobs.filter((j) => j.status === 'done').length,
        failed: jobs.filter((j) => j.status === 'failed').length,
        canceled: jobs.filter((j) => j.status === 'canceled').length,
      },
      recentJobs: jobs.slice(0, 6),
      voicesCount: voices.length,
      projectsCount: projects.length,
      runtimeMode: runtime.mode,
      chatterboxConfigured,
    };
    return jsonResponse(summary);
  }

  // --------------------------------------------------------------------------
  // 4. Armazenamento Cloudflare R2 — Geração de Ticket de Upload Assinado
  // --------------------------------------------------------------------------
  if (method === 'POST' && path === '/api/storage/upload-url') {
    const body = await readJsonBody<{
      fileName?: string;
      mimeType?: string;
      sizeBytes?: number;
      moduleOrigin?: string;
    }>(request);

    const validation = validateAudioUploadMeta(
      String(body?.fileName || ''),
      String(body?.mimeType || ''),
      Number(body?.sizeBytes || 0)
    );
    if (!validation.valid) {
      return errorResponse(validation.error || 'Arquivo inválido.', 400);
    }

    const assetId = makeId('ast');
    const moduleOrigin = String(body?.moduleOrigin || 'studio');
    const r2Key = buildSafeR2Key(user.workspaceId, moduleOrigin, assetId, validation.sanitizedFileName!);
    const ttlSec = Number(env.R2_SIGNED_URL_TTL_SECONDS || 900);
    const expiresEpochSec = Math.floor(Date.now() / 1000) + ttlSec;

    const putSig = await signR2Action(env, 'PUT', r2Key, expiresEpochSec);
    const getSig = await signR2Action(env, 'GET', r2Key, expiresEpochSec);

    await runtime.repo.createAudioAsset({
      id: assetId,
      workspaceId: user.workspaceId,
      userId: user.id,
      r2Key,
      fileName: validation.sanitizedFileName!,
      mimeType: String(body?.mimeType || 'audio/wav'),
      sizeBytes: Number(body?.sizeBytes || 0),
      durationSeconds: 0,
      sampleRateHz: 48000,
      moduleOrigin,
      status: 'pending_upload',
      createdAt: new Date().toISOString(),
    });

    const queryKey = encodeURIComponent(r2Key);
    return jsonResponse({
      assetId,
      r2Key,
      uploadUrl: `/api/storage/object?key=${queryKey}&exp=${expiresEpochSec}&sig=${putSig}`,
      downloadUrl: `/api/storage/object?key=${queryKey}&exp=${expiresEpochSec}&sig=${getSig}`,
      expiresAt: new Date(expiresEpochSec * 1000).toISOString(),
      maxBytes: 150 * 1024 * 1024,
      storageMode: runtime.mode === 'cloudflare_edge' ? 'cloudflare_r2' : 'preview_memory_r2',
    });
  }

  // --------------------------------------------------------------------------
  // 5. Galeria de Vozes, Clone & Design
  // --------------------------------------------------------------------------
  if (method === 'GET' && path === '/api/voices') {
    const voices = await runtime.repo.listVoices(user.workspaceId);
    return jsonResponse({ voices });
  }

  if (method === 'POST' && path === '/api/voices') {
    if (!hasRoleAccess(user.role, ['admin', 'operador', 'cliente'])) {
      return errorResponse('Sem permissão para criar perfis de voz.', 403, 'FORBIDDEN');
    }
    const body = await readJsonBody<{
      name?: string;
      origin?: 'galeria' | 'clone' | 'design';
      language?: string;
      accent?: string;
      gender?: 'feminina' | 'masculina' | 'neutra';
      ageGroup?: 'jovem' | 'adulta' | 'madura';
      useCase?: string;
      licenseType?: 'pessoal' | 'comercial';
      description?: string;
      parameters?: VoiceProfile['parameters'];
      consentId?: string | null;
      r2SampleKey?: string | null;
    }>(request);

    const name = String(body?.name || '').trim();
    if (name.length < 2) {
      return errorResponse('Informe um nome válido para a voz (mínimo 2 caracteres).', 400);
    }

    const origin = body?.origin || 'design';
    if (origin === 'clone' && !body?.consentId) {
      return errorResponse('Clonagem de voz exige consentimento registrado antes de salvar.', 400);
    }

    const newVoice: VoiceProfile = {
      id: makeId('voice'),
      workspaceId: user.workspaceId,
      name,
      origin,
      language: String(body?.language || 'pt-BR'),
      accent: String(body?.accent || 'Sudeste Neutro'),
      gender: body?.gender || 'neutra',
      ageGroup: body?.ageGroup || 'adulta',
      useCase: String(body?.useCase || 'Estúdio'),
      licenseType: body?.licenseType || user.licenseType,
      engineId: 'eng_chatterbox_mit',
      description: String(body?.description || 'Perfil configurado no KONIG Voice.'),
      parameters: body?.parameters || {
        age: 32,
        pitch: 0,
        pace: 1.0,
        emotion: 'neutro',
        accent: 'Sudeste Neutro',
      },
      waveform: [
        0.22, 0.45, 0.67, 0.52, 0.78, 0.61, 0.39, 0.73, 0.82, 0.48, 0.31, 0.59,
        0.74, 0.44, 0.28, 0.63, 0.71, 0.46, 0.33, 0.57, 0.65, 0.41, 0.26, 0.34,
      ],
      sampleDurationSec: 8.0,
      isFavorite: false,
      consentId: body?.consentId || null,
      r2SampleKey: body?.r2SampleKey || null,
      isDemo: user.isDemoSession,
      createdAt: new Date().toISOString(),
    };

    const saved = await runtime.repo.createVoice(newVoice);
    return jsonResponse({ voice: saved }, 201);
  }

  const favoriteMatch = path.match(/^\/api\/voices\/([^/]+)\/favorite$/);
  if (method === 'PATCH' && favoriteMatch) {
    const updated = await runtime.repo.toggleVoiceFavorite(user.workspaceId, favoriteMatch[1]);
    if (!updated) return errorResponse('Voz não encontrada.', 404, 'NOT_FOUND');
    return jsonResponse({ voice: updated });
  }

  // --------------------------------------------------------------------------
  // 6. Consentimentos de Voz
  // --------------------------------------------------------------------------
  if (method === 'GET' && path === '/api/consents') {
    const consents = await runtime.repo.listConsents(user.workspaceId);
    return jsonResponse({ consents });
  }

  if (method === 'POST' && path === '/api/consents') {
    const body = await readJsonBody<{
      voiceOwnerName?: string;
      authorizationType?: 'propria' | 'terceiro_autorizado';
      documentReference?: string;
      accepted?: boolean;
      sampleAssetId?: string | null;
    }>(request);

    if (!body?.accepted) {
      return errorResponse('É obrigatório aceitar formalmente o termo de autorização de voz.', 400);
    }
    const owner = String(body.voiceOwnerName || '').trim();
    if (owner.length < 2) {
      return errorResponse('Informe o nome completo do titular da voz.', 400);
    }

    const record: VoiceConsentRecord = {
      id: makeId('cons'),
      workspaceId: user.workspaceId,
      userId: user.id,
      voiceOwnerName: owner,
      authorizationType: body.authorizationType || 'propria',
      documentReference: String(body.documentReference || 'AUTO-DECLARACAO'),
      consentTextVersion: 'KONIG-VOZ-RESP-v1',
      accepted: true,
      sampleAssetId: body.sampleAssetId || null,
      createdAt: new Date().toISOString(),
    };

    const saved = await runtime.repo.createConsent(record);
    return jsonResponse({ consent: saved }, 201);
  }

  // --------------------------------------------------------------------------
  // 7. Projetos & Fila de Jobs (Cloudflare Queues + Chatterbox MIT + Ledger)
  // --------------------------------------------------------------------------
  if (method === 'GET' && path === '/api/projects') {
    const projects = await runtime.repo.listProjects(user.workspaceId);
    return jsonResponse({ projects });
  }

  if (method === 'POST' && path === '/api/projects') {
    const body = await readJsonBody<{
      module?: ModuleId;
      title?: string;
      description?: string;
      priority?: JobPriority;
      payload?: Record<string, unknown>;
    }>(request);

    const title = String(body?.title || '').trim();
    if (title.length < 2) {
      return errorResponse('Informe um título para o projeto.', 400);
    }
    const now = new Date().toISOString();
    const project: StudioProject = {
      id: makeId('proj'),
      workspaceId: user.workspaceId,
      module: body?.module || 'stories',
      title,
      description: String(body?.description || 'Projeto salvo no estúdio KONIG Voice.'),
      status: chatterboxConfigured ? 'em_fila' : 'aguardando_integracao',
      priority: body?.priority || 'normal',
      payload: body?.payload || {},
      isDemo: user.isDemoSession,
      createdAt: now,
      updatedAt: now,
    };
    const saved = await runtime.repo.createProject(project);
    return jsonResponse({ project: saved }, 201);
  }

  if (method === 'GET' && path === '/api/jobs') {
    const jobs = await runtime.repo.listJobs(user.workspaceId);
    const credits = await runtime.repo.getCreditSummary(user.workspaceId);
    return jsonResponse({ jobs, credits, chatterboxConfigured });
  }

  if (method === 'POST' && path === '/api/jobs') {
    const body = await readJsonBody<{
      module?: ModuleId;
      title?: string;
      engineId?: string;
      priority?: JobPriority;
      projectId?: string | null;
      estimatedCredits?: number;
      payload?: Record<string, unknown>;
    }>(request);

    const title = String(body?.title || '').trim();
    if (title.length < 3) {
      return errorResponse('Informe um título descritivo para o job.', 400);
    }

    const engineId = String(body?.engineId || 'eng_chatterbox_mit');
    const creditsNeeded = Math.max(5, Math.min(5000, Number(body?.estimatedCredits || 45)));
    const summary = await runtime.repo.getCreditSummary(user.workspaceId);
    if (summary.balance < creditsNeeded) {
      return errorResponse(
        'Saldo de créditos insuficiente para enfileirar este job.',
        402,
        'INSUFFICIENT_CREDITS'
      );
    }

    const jobId = makeId('job');
    const now = new Date().toISOString();
    const dispatchResult = await chatterboxAdapter.dispatchJob(env, {
      jobId,
      workspaceId: user.workspaceId,
      module: body?.module || 'voice-design',
      engineId,
      payload: body?.payload || {},
    });

    const job: StudioJob = {
      id: jobId,
      workspaceId: user.workspaceId,
      projectId: body?.projectId || null,
      module: body?.module || 'voice-design',
      title,
      engineId,
      status: dispatchResult.status,
      priority: body?.priority || 'normal',
      progress: dispatchResult.status === 'processing' ? 10 : 0,
      creditsReserved: creditsNeeded,
      payload: body?.payload || {},
      statusMessage: dispatchResult.message,
      isDemo: user.isDemoSession,
      createdAt: now,
      updatedAt: now,
    };

    await runtime.repo.createJob(job);
    await runtime.repo.appendLedgerEntry({
      id: makeId('led'),
      workspaceId: user.workspaceId,
      jobId,
      entryType: 'reserve',
      amount: -creditsNeeded,
      reason: `Reserva de créditos · ${title}`,
      createdAt: now,
    });

    await runtime.queue.send({
      jobId,
      workspaceId: user.workspaceId,
      module: job.module,
      engineId,
      enqueuedAt: now,
    });

    const updatedCredits = await runtime.repo.getCreditSummary(user.workspaceId);
    return jsonResponse({ job, credits: updatedCredits }, 201);
  }

  const jobActionMatch = path.match(/^\/api\/jobs\/([^/]+)\/action$/);
  if (method === 'POST' && jobActionMatch) {
    if (!hasRoleAccess(user.role, ['admin', 'operador', 'cliente'])) {
      return errorResponse('Acesso negado à gestão da fila.', 403, 'FORBIDDEN');
    }
    const jobId = jobActionMatch[1];
    const body = await readJsonBody<{ action?: JobAction }>(request);
    const action = body?.action;
    if (!action || !['pause', 'retry', 'cancel', 'resume'].includes(action)) {
      return errorResponse('Ação de fila inválida. Use pause, retry, resume ou cancel.', 400);
    }

    const job = await runtime.repo.getJob(user.workspaceId, jobId);
    if (!job) return errorResponse('Job não encontrado.', 404, 'NOT_FOUND');

    const result = computeJobActionResult(job, action, chatterboxConfigured);
    if (!result.allowed) {
      return errorResponse(result.statusMessage, 409, 'INVALID_TRANSITION');
    }

    const refundedAmount = result.refundCredits ? job.creditsReserved : 0;
    const updated = await runtime.repo.updateJob(user.workspaceId, jobId, {
      status: result.nextStatus,
      progress: result.nextProgress,
      creditsReserved: result.refundCredits ? 0 : job.creditsReserved,
      statusMessage: result.statusMessage,
    });

    if (refundedAmount > 0) {
      await runtime.repo.appendLedgerEntry({
        id: makeId('led'),
        workspaceId: user.workspaceId,
        jobId,
        entryType: 'refund',
        amount: refundedAmount,
        reason: `Estorno por cancelamento · ${job.title}`,
        createdAt: new Date().toISOString(),
      });
    }

    const credits = await runtime.repo.getCreditSummary(user.workspaceId);
    return jsonResponse({ job: updated, credits });
  }

  // --------------------------------------------------------------------------
  // 8. Transcrições
  // --------------------------------------------------------------------------
  if (method === 'GET' && path === '/api/transcriptions') {
    const transcriptions = await runtime.repo.listTranscriptions(user.workspaceId);
    return jsonResponse({ transcriptions });
  }

  const transMatch = path.match(/^\/api\/transcriptions\/([^/]+)$/);
  if (method === 'PATCH' && transMatch) {
    const body = await readJsonBody<{ segments?: TranscriptionSegment[] }>(request);
    if (!Array.isArray(body?.segments)) {
      return errorResponse('Lista de segmentos inválida.', 400);
    }
    const updated = await runtime.repo.updateTranscription(
      user.workspaceId,
      transMatch[1],
      body.segments
    );
    if (!updated) return errorResponse('Transcrição não encontrada.', 404, 'NOT_FOUND');
    return jsonResponse({ transcription: updated });
  }

  // --------------------------------------------------------------------------
  // 9. Motores, Licenças & Ledger de Créditos
  // --------------------------------------------------------------------------
  if (method === 'GET' && path === '/api/engines') {
    const engines = await runtime.repo.listEngines();
    const enriched = engines.map((eng) => {
      const isChatterbox = eng.code === 'chatterbox-mit-http';
      return {
        ...eng,
        endpointConfigured: isChatterbox ? chatterboxConfigured : false,
        status: isChatterbox && chatterboxConfigured ? 'ready' : eng.status,
      };
    });
    const credits = await runtime.repo.getCreditSummary(user.workspaceId);
    return jsonResponse({ engines: enriched, credits });
  }

  if (method === 'GET' && path === '/api/credits/ledger') {
    const [credits, ledger] = await Promise.all([
      runtime.repo.getCreditSummary(user.workspaceId),
      runtime.repo.listCreditLedger(user.workspaceId),
    ]);
    return jsonResponse({ credits, ledger });
  }

  return errorResponse('Rota da API não encontrada.', 404, 'ROUTE_NOT_FOUND');
}
