import type {
  AdminUserSummary,
  AuditEntry,
  AuthSessionResponse,
  CreditLedgerEntry,
  CreditSummary,
  DashboardSummary,
  InviteSummary,
  JobPriority,
  ModuleId,
  SessionSummary,
  SignedUploadTicket,
  StudioJob,
  StudioProject,
  TranscriptionRecord,
  TranscriptionSegment,
  VoiceConsentRecord,
  VoiceEngine,
  VoiceProfile,
} from '../../shared/types';
import type { JobAction } from '../../shared/studioLogic';

/**
 * KONIG Voice — Bravo Labs
 * Cliente HTTP tipado para a API em Cloudflare Pages Functions (`/api/*`).
 * Token Bearer em memória + sessionStorage (some ao fechar a aba; sessão no
 * servidor expira em 12h no KV). Recarregar a página não desloga mais.
 */

const SESSION_STORAGE_KEY = 'konig-voice-session-token';

let memoryBearerToken: string | null = (() => {
  try {
    return window.sessionStorage.getItem(SESSION_STORAGE_KEY);
  } catch {
    return null;
  }
})();

export function setAuthToken(token: string | null): void {
  memoryBearerToken = token;
  try {
    if (token) {
      window.sessionStorage.setItem(SESSION_STORAGE_KEY, token);
    } else {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch {
    // sessionStorage indisponível: sessão segue só em memória.
  }
}

export function getAuthToken(): string | null {
  return memoryBearerToken;
}

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function requestJson<T>(
  path: string,
  options: { method?: string; body?: unknown; auth?: boolean } = {}
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.auth !== false && memoryBearerToken) {
    headers.Authorization = `Bearer ${memoryBearerToken}`;
  }

  const response = await fetch(path, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(
      (data as { error?: string }).error || `Erro HTTP ${response.status}`,
      response.status,
      (data as { code?: string }).code
    );
  }
  return data as T;
}

export const apiClient = {
  getGateStatus() {
    return requestJson<{
      bootstrapRequired: boolean;
      bootstrapMode: 'locked' | 'passcode' | 'done';
      gateProvider: string;
      runtimeMode: string;
      chatterboxConfigured: boolean;
    }>('/api/gate/status', { auth: false });
  },

  bootstrapAdmin(payload: {
    name: string;
    email: string;
    password: string;
    adminCode: string;
    responsibleUseAccepted: boolean;
  }) {
    return requestJson<AuthSessionResponse>('/api/gate/bootstrap-admin', {
      method: 'POST',
      body: payload,
      auth: false,
    });
  },

  login(payload: { email: string; password: string; responsibleUseAccepted: boolean }) {
    return requestJson<AuthSessionResponse>('/api/gate/login', {
      method: 'POST',
      body: payload,
      auth: false,
    });
  },

  redeemInvite(payload: {
    code: string;
    name: string;
    email: string;
    password: string;
    responsibleUseAccepted: boolean;
  }) {
    return requestJson<AuthSessionResponse & { inviteLabel?: string }>('/api/gate/invite', {
      method: 'POST',
      body: payload,
      auth: false,
    });
  },

  enterDemo(responsibleUseAccepted = true) {
    return requestJson<AuthSessionResponse>('/api/gate/demo', {
      method: 'POST',
      body: { responsibleUseAccepted },
      auth: false,
    });
  },

  submitAccessRequest(payload: {
    name: string;
    email: string;
    organization: string;
    useCase: string;
    responsibleUseAccepted: boolean;
  }) {
    return requestJson<{ message: string }>('/api/gate/access-request', {
      method: 'POST',
      body: payload,
      auth: false,
    });
  },

  getMe() {
    return requestJson<{
      user: AuthSessionResponse['user'];
      credits: CreditSummary;
      expiresAt: string;
    }>('/api/gate/me');
  },

  logout() {
    return requestJson<{ loggedOut: boolean }>('/api/gate/logout', { method: 'POST' });
  },

  getDashboard() {
    return requestJson<DashboardSummary>('/api/dashboard');
  },

  getVoices() {
    return requestJson<{ voices: VoiceProfile[] }>('/api/voices');
  },

  createVoice(payload: {
    name: string;
    origin: 'galeria' | 'clone' | 'design';
    language: string;
    accent: string;
    gender: 'feminina' | 'masculina' | 'neutra';
    ageGroup: 'jovem' | 'adulta' | 'madura';
    useCase: string;
    licenseType: 'pessoal' | 'comercial';
    description: string;
    parameters: VoiceProfile['parameters'];
    consentId?: string | null;
    r2SampleKey?: string | null;
  }) {
    return requestJson<{ voice: VoiceProfile }>('/api/voices', { method: 'POST', body: payload });
  },

  toggleVoiceFavorite(voiceId: string) {
    return requestJson<{ voice: VoiceProfile }>(`/api/voices/${voiceId}/favorite`, {
      method: 'PATCH',
    });
  },

  getConsents() {
    return requestJson<{ consents: VoiceConsentRecord[] }>('/api/consents');
  },

  createConsent(payload: {
    voiceOwnerName: string;
    authorizationType: 'propria' | 'terceiro_autorizado';
    documentReference: string;
    accepted: boolean;
    sampleAssetId?: string | null;
  }) {
    return requestJson<{ consent: VoiceConsentRecord }>('/api/consents', {
      method: 'POST',
      body: payload,
    });
  },

  getProjects() {
    return requestJson<{ projects: StudioProject[] }>('/api/projects');
  },

  createProject(payload: {
    module: ModuleId;
    title: string;
    description: string;
    priority?: JobPriority;
    payload?: Record<string, unknown>;
  }) {
    return requestJson<{ project: StudioProject }>('/api/projects', {
      method: 'POST',
      body: payload,
    });
  },

  getJobs() {
    return requestJson<{
      jobs: StudioJob[];
      credits: CreditSummary;
      chatterboxConfigured: boolean;
    }>('/api/jobs');
  },

  createJob(payload: {
    module: ModuleId;
    title: string;
    engineId: string;
    priority?: JobPriority;
    projectId?: string | null;
    estimatedCredits?: number;
    payload?: Record<string, unknown>;
  }) {
    return requestJson<{ job: StudioJob; credits: CreditSummary }>('/api/jobs', {
      method: 'POST',
      body: payload,
    });
  },

  actOnJob(jobId: string, action: JobAction) {
    return requestJson<{ job: StudioJob; credits: CreditSummary }>(`/api/jobs/${jobId}/action`, {
      method: 'POST',
      body: { action },
    });
  },

  getTranscriptions() {
    return requestJson<{ transcriptions: TranscriptionRecord[] }>('/api/transcriptions');
  },

  updateTranscription(id: string, segments: TranscriptionSegment[]) {
    return requestJson<{ transcription: TranscriptionRecord }>(`/api/transcriptions/${id}`, {
      method: 'PATCH',
      body: { segments },
    });
  },

  getEngines() {
    return requestJson<{ engines: VoiceEngine[]; credits: CreditSummary }>('/api/engines');
  },

  // ---- Seção superadmin (dono): back barra quem não é superadmin (403) ----
  getSuperadminOverview() {
    return requestJson<{
      users: AdminUserSummary[];
      usersByRole: Record<string, number>;
      invites: InviteSummary[];
      jobsByStatus: Record<string, number>;
      recentJobs: StudioJob[];
      credits: CreditSummary;
      ledger: CreditLedgerEntry[];
      engines: VoiceEngine[];
      sessions: SessionSummary[];
      audit: AuditEntry[];
      health: {
        runtimeMode: string;
        repositoryMode: string;
        gateProvider: string;
        chatterboxConfigured: boolean;
        jobsKillSwitch: boolean;
        bootstrapClosed: boolean;
        bindings: { d1: boolean; sessionKv: boolean; r2: boolean; queue: boolean };
      };
    }>('/api/superadmin/overview');
  },

  createInvite(payload: {
    code: string;
    label: string;
    grantedRole: 'admin' | 'operador' | 'cliente';
    licenseType?: 'pessoal' | 'comercial';
    creditGrant?: number;
    maxUses?: number;
    expiresAt?: string | null;
  }) {
    return requestJson<{ invite: InviteSummary }>('/api/gate/invites', {
      method: 'POST',
      body: payload,
    });
  },

  updateSuperadminUser(
    userId: string,
    payload: { role?: 'admin' | 'operador' | 'cliente'; status?: 'active' | 'suspended' }
  ) {
    return requestJson<{ user: AdminUserSummary | null; revokedSessions: number }>(
      `/api/superadmin/users/${encodeURIComponent(userId)}`,
      { method: 'PATCH', body: payload }
    );
  },

  revokeSuperadminInvite(inviteId: string) {
    return requestJson<{ revoked: boolean }>(
      `/api/superadmin/invites/${encodeURIComponent(inviteId)}/revoke`,
      { method: 'POST' }
    );
  },

  revokeSuperadminSession(payload: { sessionKey?: string; userId?: string }) {
    return requestJson<{ revoked: number }>('/api/superadmin/sessions/revoke', {
      method: 'POST',
      body: payload,
    });
  },

  adjustSuperadminCredits(payload: { amount: number; reason: string }) {
    return requestJson<{ entry: CreditLedgerEntry; credits: CreditSummary }>(
      '/api/superadmin/credits/adjust',
      { method: 'POST', body: payload }
    );
  },

  setJobsKillSwitch(payload: { enabled: boolean; cancelActive?: boolean }) {
    return requestJson<{ jobsKillSwitch: boolean; canceled: number; refunded: number }>(
      '/api/superadmin/jobs/kill-switch',
      { method: 'POST', body: payload }
    );
  },

  getCreditLedger() {
    return requestJson<{ credits: CreditSummary; ledger: CreditLedgerEntry[] }>(
      '/api/credits/ledger'
    );
  },

  async uploadAudioToR2(file: File, moduleOrigin: string): Promise<SignedUploadTicket> {
    const ticket = await requestJson<SignedUploadTicket>('/api/storage/upload-url', {
      method: 'POST',
      body: {
        fileName: file.name,
        mimeType: file.type || 'audio/wav',
        sizeBytes: file.size || 1024,
        moduleOrigin,
      },
    });

    const putRes = await fetch(ticket.uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': file.type || 'audio/wav' },
      body: file,
    });
    if (!putRes.ok) {
      throw new ApiError('Falha ao enviar arquivo pela URL assinada do Cloudflare R2.', putRes.status);
    }
    return ticket;
  },
};
