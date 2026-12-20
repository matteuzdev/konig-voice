import type { CF_D1Database } from '../env';
import type {
  AuditEntry,
  CreditLedgerEntry,
  CreditSummary,
  JobStatus,
  StudioJob,
  StudioProject,
  TranscriptionRecord,
  VoiceConsentRecord,
  VoiceEngine,
  VoiceProfile,
} from '../../shared/types';
import {
  DEMO_CONSENTS,
  DEMO_ENGINES,
  DEMO_INVITE_LICENSES,
  DEMO_JOBS,
  DEMO_LEDGER,
  DEMO_PROJECTS,
  DEMO_TRANSCRIPTIONS,
  DEMO_VOICES,
  DEMO_WORKSPACE_ID,
  type AccessRequestRecord,
  type AudioAssetRecord,
  type InviteLicenseRecord,
  type StoredUserRecord,
} from '../data/demoSeed';

/**
 * KONIG Voice — Bravo Labs
 * Camada de repositório portável:
 *  - Produção Cloudflare: `createD1StudioRepository(env.DB)` com SQL parametrizado em D1.
 *  - Preview AI Studio / Testes: `createMemoryStudioRepository()` em memória (zero disco local).
 */

export interface StudioRepository {
  readonly mode: 'cloudflare_d1' | 'preview_memory';

  // Users & Bootstrap
  countAdmins(): Promise<number>;
  countSuperadmins(): Promise<number>;
  findUserByEmail(email: string): Promise<StoredUserRecord | null>;
  createUser(user: StoredUserRecord): Promise<StoredUserRecord>;
  listUsers(): Promise<StoredUserRecord[]>;
  updateUserAccess(
    userId: string,
    patch: Partial<Pick<StoredUserRecord, 'role' | 'status'>>
  ): Promise<StoredUserRecord | null>;

  // Invites & Access Requests
  findInviteByCode(code: string): Promise<InviteLicenseRecord | null>;
  createInviteLicense(invite: InviteLicenseRecord): Promise<InviteLicenseRecord>;
  incrementInviteUsage(inviteId: string): Promise<void>;
  listInvites(): Promise<InviteLicenseRecord[]>;
  revokeInvite(inviteId: string): Promise<boolean>;
  createAccessRequest(req: AccessRequestRecord): Promise<AccessRequestRecord>;

  // Auditoria de acesso (superadmin)
  appendAudit(entry: AuditEntry): Promise<void>;
  listAudit(limit?: number): Promise<AuditEntry[]>;

  // Credits & Ledger
  getCreditSummary(workspaceId: string): Promise<CreditSummary>;
  listCreditLedger(workspaceId: string): Promise<CreditLedgerEntry[]>;
  appendLedgerEntry(entry: Omit<CreditLedgerEntry, 'balanceAfter'>): Promise<CreditLedgerEntry>;

  // Voices & Consents
  listVoices(workspaceId: string): Promise<VoiceProfile[]>;
  createVoice(voice: VoiceProfile): Promise<VoiceProfile>;
  toggleVoiceFavorite(workspaceId: string, voiceId: string): Promise<VoiceProfile | null>;
  listConsents(workspaceId: string): Promise<VoiceConsentRecord[]>;
  createConsent(consent: VoiceConsentRecord): Promise<VoiceConsentRecord>;

  // Engines
  listEngines(): Promise<VoiceEngine[]>;

  // Projects
  listProjects(workspaceId: string): Promise<StudioProject[]>;
  createProject(project: StudioProject): Promise<StudioProject>;
  updateProject(
    workspaceId: string,
    projectId: string,
    patch: Partial<Pick<StudioProject, 'title' | 'description' | 'status' | 'priority' | 'payload'>>
  ): Promise<StudioProject | null>;

  // Jobs
  listJobs(workspaceId: string): Promise<StudioJob[]>;
  listAllJobs(limit?: number): Promise<StudioJob[]>;
  getJob(workspaceId: string, jobId: string): Promise<StudioJob | null>;
  createJob(job: StudioJob): Promise<StudioJob>;
  updateJob(
    workspaceId: string,
    jobId: string,
    patch: Partial<Pick<StudioJob, 'status' | 'progress' | 'creditsReserved' | 'statusMessage'>>
  ): Promise<StudioJob | null>;

  // Transcriptions
  listTranscriptions(workspaceId: string): Promise<TranscriptionRecord[]>;
  updateTranscription(
    workspaceId: string,
    transcriptionId: string,
    segments: TranscriptionRecord['segments']
  ): Promise<TranscriptionRecord | null>;

  // Audio Assets (R2 metadata)
  createAudioAsset(asset: AudioAssetRecord): Promise<AudioAssetRecord>;
  markAudioAssetUploaded(r2Key: string, sizeBytes: number): Promise<void>;
}

const MONTHLY_LIMIT_DEFAULT = 25000;

export function createMemoryStudioRepository(): StudioRepository {
  const users: StoredUserRecord[] = [];
  const invites: InviteLicenseRecord[] = DEMO_INVITE_LICENSES.map((i) => ({ ...i }));
  const accessRequests: AccessRequestRecord[] = [];
  const engines: VoiceEngine[] = DEMO_ENGINES.map((e) => ({
    ...e,
    capabilities: [...e.capabilities],
  }));
  const voices: VoiceProfile[] = DEMO_VOICES.map((v) => ({
    ...v,
    parameters: { ...v.parameters },
    waveform: [...v.waveform],
  }));
  const consents: VoiceConsentRecord[] = DEMO_CONSENTS.map((c) => ({ ...c }));
  const projects: StudioProject[] = DEMO_PROJECTS.map((p) => ({ ...p, payload: { ...p.payload } }));
  const jobs: StudioJob[] = DEMO_JOBS.map((j) => ({ ...j, payload: { ...j.payload } }));
  const ledger: CreditLedgerEntry[] = DEMO_LEDGER.map((l) => ({ ...l }));
  const transcriptions: TranscriptionRecord[] = DEMO_TRANSCRIPTIONS.map((t) => ({
    ...t,
    segments: t.segments.map((s) => ({ ...s })),
  }));
  const assets: AudioAssetRecord[] = [];
  const auditLog: AuditEntry[] = [];

  function computeSummary(workspaceId: string): CreditSummary {
    const entries = ledger.filter((e) => e.workspaceId === workspaceId);
    const balance = entries.length > 0 ? entries[entries.length - 1].balanceAfter : MONTHLY_LIMIT_DEFAULT;
    const usedThisCycle = entries
      .filter((e) => e.entryType === 'debit')
      .reduce((acc, e) => acc + Math.abs(e.amount), 0);
    const reserved = jobs
      .filter((j) => j.workspaceId === workspaceId && j.creditsReserved > 0)
      .reduce((acc, j) => acc + j.creditsReserved, 0);
    return {
      balance,
      monthlyLimit: MONTHLY_LIMIT_DEFAULT,
      usedThisCycle,
      reserved,
    };
  }

  return {
    mode: 'preview_memory',

    async countAdmins() {
      return users.filter((u) => u.role === 'admin' || u.role === 'superadmin').length;
    },

    async countSuperadmins() {
      return users.filter((u) => u.role === 'superadmin').length;
    },

    async listUsers() {
      return users.map((u) => ({ ...u }));
    },

    async updateUserAccess(userId, patch) {
      const idx = users.findIndex((u) => u.id === userId);
      if (idx === -1) return null;
      users[idx] = { ...users[idx], ...patch };
      return { ...users[idx] };
    },

    async findUserByEmail(email) {
      const normalized = email.trim().toLowerCase();
      return users.find((u) => u.email.toLowerCase() === normalized) || null;
    },

    async createUser(user) {
      users.push({ ...user, email: user.email.trim().toLowerCase() });
      return user;
    },

    async findInviteByCode(code) {
      const normalized = code.trim().toUpperCase();
      return invites.find((i) => i.code.toUpperCase() === normalized) || null;
    },

    async createInviteLicense(invite) {
      invites.unshift({ ...invite, code: invite.code.trim().toUpperCase() });
      return invite;
    },

    async incrementInviteUsage(inviteId) {
      const inv = invites.find((i) => i.id === inviteId);
      if (inv) {
        inv.usedCount += 1;
        if (inv.usedCount >= inv.maxUses) {
          inv.status = 'exhausted';
        }
      }
    },

    async listInvites() {
      return invites.map((i) => ({ ...i }));
    },

    async revokeInvite(inviteId) {
      const inv = invites.find((i) => i.id === inviteId);
      if (!inv) return false;
      inv.status = 'revoked';
      return true;
    },

    async createAccessRequest(req) {
      accessRequests.unshift(req);
      return req;
    },

    async appendAudit(entry) {
      auditLog.unshift({ ...entry });
      if (auditLog.length > 500) auditLog.length = 500;
    },

    async listAudit(limit = 100) {
      return auditLog.slice(0, limit).map((e) => ({ ...e }));
    },

    async getCreditSummary(workspaceId) {
      return computeSummary(workspaceId);
    },

    async listCreditLedger(workspaceId) {
      return ledger
        .filter((e) => e.workspaceId === workspaceId)
        .slice()
        .reverse();
    },

    async appendLedgerEntry(entry) {
      const current = computeSummary(entry.workspaceId).balance;
      const balanceAfter = Math.max(0, current + entry.amount);
      const saved: CreditLedgerEntry = { ...entry, balanceAfter };
      ledger.push(saved);
      return saved;
    },

    async listVoices(workspaceId) {
      return voices.filter((v) => v.workspaceId === workspaceId || v.workspaceId === DEMO_WORKSPACE_ID);
    },

    async createVoice(voice) {
      voices.unshift(voice);
      return voice;
    },

    async toggleVoiceFavorite(workspaceId, voiceId) {
      const target = voices.find(
        (v) => v.id === voiceId && (v.workspaceId === workspaceId || v.workspaceId === DEMO_WORKSPACE_ID)
      );
      if (!target) return null;
      target.isFavorite = !target.isFavorite;
      return { ...target };
    },

    async listConsents(workspaceId) {
      return consents.filter((c) => c.workspaceId === workspaceId || c.workspaceId === DEMO_WORKSPACE_ID);
    },

    async createConsent(consent) {
      consents.unshift(consent);
      return consent;
    },

    async listEngines() {
      return engines.map((e) => ({ ...e, capabilities: [...e.capabilities] }));
    },

    async listProjects(workspaceId) {
      return projects.filter((p) => p.workspaceId === workspaceId || p.workspaceId === DEMO_WORKSPACE_ID);
    },

    async createProject(project) {
      projects.unshift(project);
      return project;
    },

    async updateProject(workspaceId, projectId, patch) {
      const idx = projects.findIndex(
        (p) => p.id === projectId && (p.workspaceId === workspaceId || p.workspaceId === DEMO_WORKSPACE_ID)
      );
      if (idx === -1) return null;
      projects[idx] = {
        ...projects[idx],
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      return { ...projects[idx] };
    },

    async listJobs(workspaceId) {
      return jobs.filter((j) => j.workspaceId === workspaceId || j.workspaceId === DEMO_WORKSPACE_ID);
    },

    async listAllJobs(limit = 200) {
      return jobs.slice(0, limit).map((j) => ({ ...j, payload: { ...j.payload } }));
    },

    async getJob(workspaceId, jobId) {
      const found = jobs.find(
        (j) => j.id === jobId && (j.workspaceId === workspaceId || j.workspaceId === DEMO_WORKSPACE_ID)
      );
      return found ? { ...found } : null;
    },

    async createJob(job) {
      jobs.unshift(job);
      return job;
    },

    async updateJob(workspaceId, jobId, patch) {
      const idx = jobs.findIndex(
        (j) => j.id === jobId && (j.workspaceId === workspaceId || j.workspaceId === DEMO_WORKSPACE_ID)
      );
      if (idx === -1) return null;
      jobs[idx] = {
        ...jobs[idx],
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      return { ...jobs[idx] };
    },

    async listTranscriptions(workspaceId) {
      return transcriptions.filter(
        (t) => t.workspaceId === workspaceId || t.workspaceId === DEMO_WORKSPACE_ID
      );
    },

    async updateTranscription(workspaceId, transcriptionId, segments) {
      const idx = transcriptions.findIndex(
        (t) =>
          t.id === transcriptionId &&
          (t.workspaceId === workspaceId || t.workspaceId === DEMO_WORKSPACE_ID)
      );
      if (idx === -1) return null;
      transcriptions[idx] = {
        ...transcriptions[idx],
        segments: segments.map((s) => ({ ...s })),
        updatedAt: new Date().toISOString(),
      };
      return { ...transcriptions[idx] };
    },

    async createAudioAsset(asset) {
      assets.unshift(asset);
      return asset;
    },

    async markAudioAssetUploaded(r2Key, sizeBytes) {
      const found = assets.find((a) => a.r2Key === r2Key);
      if (found) {
        found.status = 'uploaded';
        found.sizeBytes = sizeBytes;
      }
    },
  };
}

/**
 * Implementação nativa para Cloudflare D1 (SQLite na borda) usando prepared statements parametrizados.
 */

// Schema idempotente: se as migrations D1 ainda não foram aplicadas no
// banco de produção, login/bootstrap caía com "no such table" (500).
// CREATE IF NOT EXISTS não altera banco já migrado.
const D1_SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK (role IN ('superadmin','admin','operador','cliente')), status TEXT NOT NULL DEFAULT 'active', created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS workspaces (id TEXT PRIMARY KEY, name TEXT NOT NULL, license_type TEXT NOT NULL DEFAULT 'comercial', status TEXT NOT NULL DEFAULT 'active', monthly_credit_limit INTEGER NOT NULL DEFAULT 10000, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS workspace_members (workspace_id TEXT NOT NULL, user_id TEXT NOT NULL, role TEXT NOT NULL, joined_at TEXT NOT NULL, PRIMARY KEY (workspace_id, user_id))`,
  `CREATE TABLE IF NOT EXISTS invite_licenses (id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, label TEXT NOT NULL, license_type TEXT NOT NULL DEFAULT 'comercial', granted_role TEXT NOT NULL CHECK (granted_role IN ('admin','operador','cliente')), credit_grant INTEGER NOT NULL DEFAULT 5000, max_uses INTEGER NOT NULL DEFAULT 1, used_count INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'active', expires_at TEXT, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS access_requests (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, organization TEXT NOT NULL, use_case TEXT NOT NULL, responsible_use_accepted INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'received', created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS audit_log (id TEXT PRIMARY KEY, actor_id TEXT NOT NULL, actor_email TEXT NOT NULL, action TEXT NOT NULL, target TEXT NOT NULL, detail TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS credit_ledger (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, user_id TEXT, job_id TEXT, entry_type TEXT NOT NULL, amount INTEGER NOT NULL, balance_after INTEGER NOT NULL, reason TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS engines (id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, name TEXT NOT NULL, category TEXT NOT NULL, license_model TEXT NOT NULL, license_scope TEXT NOT NULL, adapter_type TEXT NOT NULL, capabilities_json TEXT NOT NULL, credit_cost_per_unit INTEGER NOT NULL DEFAULT 10, unit_label TEXT NOT NULL DEFAULT 'minuto', status TEXT NOT NULL, notes TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS voices (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, name TEXT NOT NULL, origin TEXT NOT NULL, language TEXT NOT NULL, accent TEXT NOT NULL, gender TEXT NOT NULL, age_group TEXT NOT NULL, use_case TEXT NOT NULL, license_type TEXT NOT NULL, engine_id TEXT NOT NULL, description TEXT NOT NULL, parameters_json TEXT NOT NULL, waveform_json TEXT NOT NULL, sample_duration_sec REAL NOT NULL DEFAULT 8.4, is_favorite INTEGER NOT NULL DEFAULT 0, consent_id TEXT, r2_sample_key TEXT, is_demo INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, user_id TEXT NOT NULL, module TEXT NOT NULL, title TEXT NOT NULL, description TEXT NOT NULL, status TEXT NOT NULL, priority TEXT NOT NULL DEFAULT 'normal', payload_json TEXT NOT NULL, is_demo INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS transcriptions (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, project_id TEXT, title TEXT NOT NULL, language TEXT NOT NULL, duration_seconds REAL NOT NULL DEFAULT 0, segments_json TEXT NOT NULL, status TEXT NOT NULL, is_demo INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, user_id TEXT NOT NULL, project_id TEXT, module TEXT NOT NULL, title TEXT NOT NULL, engine_id TEXT NOT NULL, status TEXT NOT NULL, priority TEXT NOT NULL DEFAULT 'normal', progress INTEGER NOT NULL DEFAULT 0, credits_reserved INTEGER NOT NULL DEFAULT 0, payload_json TEXT NOT NULL, status_message TEXT NOT NULL, is_demo INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS voice_consents (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, user_id TEXT NOT NULL, voice_owner_name TEXT NOT NULL, authorization_type TEXT NOT NULL, document_reference TEXT, consent_text_version TEXT NOT NULL, accepted INTEGER NOT NULL DEFAULT 1, sample_asset_id TEXT, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS audio_assets (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, user_id TEXT NOT NULL, r2_key TEXT NOT NULL UNIQUE, file_name TEXT NOT NULL, mime_type TEXT NOT NULL, size_bytes INTEGER NOT NULL, duration_seconds REAL NOT NULL DEFAULT 0, sample_rate_hz INTEGER NOT NULL DEFAULT 48000, module_origin TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL)`,
];
let d1SchemaReady: Promise<void> | null = null;
function ensureD1Schema(db: CF_D1Database): Promise<void> {
  d1SchemaReady ??= (async () => {
    for (const stmt of D1_SCHEMA_STATEMENTS) await db.prepare(stmt).run();
  })().catch((err) => { d1SchemaReady = null; throw err; });
  return d1SchemaReady;
}

export function createD1StudioRepository(db: CF_D1Database): StudioRepository {
  return {
    mode: 'cloudflare_d1',

    async countAdmins() {
      const row = await db
        .prepare("SELECT COUNT(*) as total FROM users WHERE role IN ('admin', 'superadmin')")
        .first<{ total: number }>();
      return Number(row?.total || 0);
    },

    async countSuperadmins() {
      await ensureD1Schema(db);
      const row = await db
        .prepare("SELECT COUNT(*) as total FROM users WHERE role = 'superadmin'")
        .first<{ total: number }>();
      return Number(row?.total || 0);
    },

    async listUsers() {
      const { results } = await db
        .prepare(
          `SELECT u.id, u.email, u.name, u.password_hash, u.role, u.status, u.created_at,
                  w.id AS workspace_id, w.name AS workspace_name, w.license_type
           FROM users u
           LEFT JOIN workspace_members wm ON wm.user_id = u.id
           LEFT JOIN workspaces w ON w.id = wm.workspace_id
           ORDER BY u.created_at ASC LIMIT 500`
        )
        .all<Record<string, unknown>>();
      return results.map((row) => ({
        id: String(row.id),
        email: String(row.email),
        name: String(row.name),
        passwordHash: String(row.password_hash),
        role: row.role as StoredUserRecord['role'],
        status: row.status as StoredUserRecord['status'],
        workspaceId: String(row.workspace_id || DEMO_WORKSPACE_ID),
        workspaceName: String(row.workspace_name || 'Estúdio KONIG Voice — Bravo Labs'),
        licenseType: (row.license_type as 'pessoal' | 'comercial') || 'comercial',
        createdAt: String(row.created_at),
      }));
    },

    async updateUserAccess(userId, patch) {
      const now = new Date().toISOString();
      if (patch.role) {
        await db
          .prepare('UPDATE users SET role = ?, updated_at = ? WHERE id = ?')
          .bind(patch.role, now, userId)
          .run();
        await db
          .prepare('UPDATE workspace_members SET role = ? WHERE user_id = ?')
          .bind(patch.role, userId)
          .run();
      }
      if (patch.status) {
        await db
          .prepare('UPDATE users SET status = ?, updated_at = ? WHERE id = ?')
          .bind(patch.status, now, userId)
          .run();
      }
      const all = await this.listUsers();
      return all.find((u) => u.id === userId) || null;
    },

    async findUserByEmail(email) {
      await ensureD1Schema(db);
      const row = await db
        .prepare(
          `SELECT u.id, u.email, u.name, u.password_hash, u.role, u.status, u.created_at,
                  w.id AS workspace_id, w.name AS workspace_name, w.license_type
           FROM users u
           LEFT JOIN workspace_members wm ON wm.user_id = u.id
           LEFT JOIN workspaces w ON w.id = wm.workspace_id
           WHERE LOWER(u.email) = LOWER(?)
           LIMIT 1`
        )
        .bind(email.trim())
        .first<Record<string, unknown>>();
      if (!row) return null;
      return {
        id: String(row.id),
        email: String(row.email),
        name: String(row.name),
        passwordHash: String(row.password_hash),
        role: row.role as StoredUserRecord['role'],
        status: row.status as StoredUserRecord['status'],
        workspaceId: String(row.workspace_id || DEMO_WORKSPACE_ID),
        workspaceName: String(row.workspace_name || 'Estúdio KONIG Voice — Bravo Labs'),
        licenseType: (row.license_type as 'pessoal' | 'comercial') || 'comercial',
        createdAt: String(row.created_at),
      };
    },

    async createUser(user) {
      const now = new Date().toISOString();
      await db
        .prepare(
          `INSERT INTO users (id, email, name, password_hash, role, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(user.id, user.email.toLowerCase(), user.name, user.passwordHash, user.role, user.status, now, now)
        .run();
      await db
        .prepare(
          `INSERT OR IGNORE INTO workspaces (id, name, license_type, status, monthly_credit_limit, created_at)
           VALUES (?, ?, ?, 'active', ?, ?)`
        )
        .bind(user.workspaceId, user.workspaceName, user.licenseType, MONTHLY_LIMIT_DEFAULT, now)
        .run();
      await db
        .prepare(
          `INSERT OR IGNORE INTO workspace_members (workspace_id, user_id, role, joined_at)
           VALUES (?, ?, ?, ?)`
        )
        .bind(user.workspaceId, user.id, user.role, now)
        .run();
      return user;
    },

    async findInviteByCode(code) {
      const row = await db
        .prepare('SELECT * FROM invite_licenses WHERE UPPER(code) = UPPER(?) LIMIT 1')
        .bind(code.trim())
        .first<Record<string, unknown>>();
      if (!row) return null;
      return {
        id: String(row.id),
        code: String(row.code),
        label: String(row.label),
        licenseType: row.license_type as 'pessoal' | 'comercial',
        grantedRole: row.granted_role as InviteLicenseRecord['grantedRole'],
        creditGrant: Number(row.credit_grant),
        maxUses: Number(row.max_uses),
        usedCount: Number(row.used_count),
        status: row.status as InviteLicenseRecord['status'],
        expiresAt: row.expires_at ? String(row.expires_at) : null,
      };
    },

    async createInviteLicense(invite) {
      await db
        .prepare(
          `INSERT INTO invite_licenses (id, code, label, license_type, granted_role, credit_grant, max_uses, used_count, status, expires_at, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          invite.id,
          invite.code.trim().toUpperCase(),
          invite.label,
          invite.licenseType,
          invite.grantedRole,
          invite.creditGrant,
          invite.maxUses,
          invite.usedCount,
          invite.status,
          invite.expiresAt,
          new Date().toISOString()
        )
        .run();
      return invite;
    },

    async incrementInviteUsage(inviteId) {
      await db
        .prepare(
          `UPDATE invite_licenses
           SET used_count = used_count + 1,
               status = CASE WHEN used_count + 1 >= max_uses THEN 'exhausted' ELSE status END
           WHERE id = ?`
        )
        .bind(inviteId)
        .run();
    },

    async listInvites() {
      const { results } = await db
        .prepare('SELECT * FROM invite_licenses ORDER BY created_at DESC LIMIT 500')
        .all<Record<string, unknown>>();
      return results.map((row) => ({
        id: String(row.id),
        code: String(row.code),
        label: String(row.label),
        licenseType: row.license_type as 'pessoal' | 'comercial',
        grantedRole: row.granted_role as InviteLicenseRecord['grantedRole'],
        creditGrant: Number(row.credit_grant),
        maxUses: Number(row.max_uses),
        usedCount: Number(row.used_count),
        status: row.status as InviteLicenseRecord['status'],
        expiresAt: row.expires_at ? String(row.expires_at) : null,
      }));
    },

    async revokeInvite(inviteId) {
      const res = await db
        .prepare("UPDATE invite_licenses SET status = 'revoked' WHERE id = ?")
        .bind(inviteId)
        .run();
      return Number(res.meta?.changes || 0) > 0;
    },

    async createAccessRequest(req) {
      await db
        .prepare(
          `INSERT INTO access_requests (id, name, email, organization, use_case, responsible_use_accepted, status, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          req.id,
          req.name,
          req.email,
          req.organization,
          req.useCase,
          req.responsibleUseAccepted ? 1 : 0,
          req.status,
          req.createdAt
        )
        .run();
      return req;
    },

    async appendAudit(entry) {
      // Tabela criada na migration 0003; CREATE IF NOT EXISTS aqui torna a
      // auditoria resiliente mesmo se o redeploy vier antes da migration.
      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS audit_log (
             id TEXT PRIMARY KEY, actor_id TEXT NOT NULL, actor_email TEXT NOT NULL,
             action TEXT NOT NULL, target TEXT NOT NULL, detail TEXT NOT NULL,
             created_at TEXT NOT NULL)`
        )
        .run();
      await db
        .prepare(
          `INSERT INTO audit_log (id, actor_id, actor_email, action, target, detail, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(entry.id, entry.actorId, entry.actorEmail, entry.action, entry.target, entry.detail, entry.createdAt)
        .run();
    },

    async listAudit(limit = 100) {
      try {
        const { results } = await db
          .prepare('SELECT * FROM audit_log ORDER BY created_at DESC LIMIT ?')
          .bind(Math.max(1, Math.min(500, limit)))
          .all<Record<string, unknown>>();
        return results.map((r) => ({
          id: String(r.id),
          actorId: String(r.actor_id),
          actorEmail: String(r.actor_email),
          action: String(r.action),
          target: String(r.target),
          detail: String(r.detail),
          createdAt: String(r.created_at),
        }));
      } catch {
        return [];
      }
    },

    async getCreditSummary(workspaceId) {
      const ws = await db
        .prepare('SELECT monthly_credit_limit FROM workspaces WHERE id = ?')
        .bind(workspaceId)
        .first<{ monthly_credit_limit: number }>();
      const latest = await db
        .prepare(
          'SELECT balance_after FROM credit_ledger WHERE workspace_id = ? ORDER BY created_at DESC LIMIT 1'
        )
        .bind(workspaceId)
        .first<{ balance_after: number }>();
      const debits = await db
        .prepare(
          "SELECT COALESCE(SUM(ABS(amount)), 0) AS used FROM credit_ledger WHERE workspace_id = ? AND entry_type = 'debit'"
        )
        .bind(workspaceId)
        .first<{ used: number }>();
      const reserved = await db
        .prepare('SELECT COALESCE(SUM(credits_reserved), 0) AS res FROM jobs WHERE workspace_id = ?')
        .bind(workspaceId)
        .first<{ res: number }>();

      const monthlyLimit = Number(ws?.monthly_credit_limit || MONTHLY_LIMIT_DEFAULT);
      return {
        balance: latest ? Number(latest.balance_after) : monthlyLimit,
        monthlyLimit,
        usedThisCycle: Number(debits?.used || 0),
        reserved: Number(reserved?.res || 0),
      };
    },

    async listCreditLedger(workspaceId) {
      const { results } = await db
        .prepare('SELECT * FROM credit_ledger WHERE workspace_id = ? ORDER BY created_at DESC LIMIT 100')
        .bind(workspaceId)
        .all<Record<string, unknown>>();
      return results.map((r) => ({
        id: String(r.id),
        workspaceId: String(r.workspace_id),
        jobId: r.job_id ? String(r.job_id) : null,
        entryType: r.entry_type as CreditLedgerEntry['entryType'],
        amount: Number(r.amount),
        balanceAfter: Number(r.balance_after),
        reason: String(r.reason),
        createdAt: String(r.created_at),
      }));
    },

    async appendLedgerEntry(entry) {
      const summary = await this.getCreditSummary(entry.workspaceId);
      const balanceAfter = Math.max(0, summary.balance + entry.amount);
      await db
        .prepare(
          `INSERT INTO credit_ledger (id, workspace_id, user_id, job_id, entry_type, amount, balance_after, reason, created_at)
           VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          entry.id,
          entry.workspaceId,
          entry.jobId,
          entry.entryType,
          entry.amount,
          balanceAfter,
          entry.reason,
          entry.createdAt
        )
        .run();
      return { ...entry, balanceAfter };
    },

    async listVoices(workspaceId) {
      const { results } = await db
        .prepare('SELECT * FROM voices WHERE workspace_id = ? ORDER BY created_at DESC')
        .bind(workspaceId)
        .all<Record<string, unknown>>();
      return results.map((r) => ({
        id: String(r.id),
        workspaceId: String(r.workspace_id),
        name: String(r.name),
        origin: r.origin as VoiceProfile['origin'],
        language: String(r.language),
        accent: String(r.accent),
        gender: r.gender as VoiceProfile['gender'],
        ageGroup: r.age_group as VoiceProfile['ageGroup'],
        useCase: String(r.use_case),
        licenseType: r.license_type as VoiceProfile['licenseType'],
        engineId: String(r.engine_id),
        description: String(r.description),
        parameters: JSON.parse(String(r.parameters_json)),
        waveform: JSON.parse(String(r.waveform_json)),
        sampleDurationSec: Number(r.sample_duration_sec),
        isFavorite: Number(r.is_favorite) === 1,
        consentId: r.consent_id ? String(r.consent_id) : null,
        r2SampleKey: r.r2_sample_key ? String(r.r2_sample_key) : null,
        isDemo: Number(r.is_demo) === 1,
        createdAt: String(r.created_at),
      }));
    },

    async createVoice(voice) {
      await db
        .prepare(
          `INSERT INTO voices (id, workspace_id, name, origin, language, accent, gender, age_group, use_case, license_type, engine_id, description, parameters_json, waveform_json, sample_duration_sec, is_favorite, consent_id, r2_sample_key, is_demo, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          voice.id,
          voice.workspaceId,
          voice.name,
          voice.origin,
          voice.language,
          voice.accent,
          voice.gender,
          voice.ageGroup,
          voice.useCase,
          voice.licenseType,
          voice.engineId,
          voice.description,
          JSON.stringify(voice.parameters),
          JSON.stringify(voice.waveform),
          voice.sampleDurationSec,
          voice.isFavorite ? 1 : 0,
          voice.consentId || null,
          voice.r2SampleKey || null,
          voice.isDemo ? 1 : 0,
          voice.createdAt
        )
        .run();
      return voice;
    },

    async toggleVoiceFavorite(workspaceId, voiceId) {
      await db
        .prepare(
          'UPDATE voices SET is_favorite = CASE WHEN is_favorite = 1 THEN 0 ELSE 1 END WHERE id = ? AND workspace_id = ?'
        )
        .bind(voiceId, workspaceId)
        .run();
      const all = await this.listVoices(workspaceId);
      return all.find((v) => v.id === voiceId) || null;
    },

    async listConsents(workspaceId) {
      const { results } = await db
        .prepare('SELECT * FROM voice_consents WHERE workspace_id = ? ORDER BY created_at DESC')
        .bind(workspaceId)
        .all<Record<string, unknown>>();
      return results.map((r) => ({
        id: String(r.id),
        workspaceId: String(r.workspace_id),
        userId: String(r.user_id),
        voiceOwnerName: String(r.voice_owner_name),
        authorizationType: r.authorization_type as VoiceConsentRecord['authorizationType'],
        documentReference: String(r.document_reference || ''),
        consentTextVersion: String(r.consent_text_version),
        accepted: Number(r.accepted) === 1,
        sampleAssetId: r.sample_asset_id ? String(r.sample_asset_id) : null,
        createdAt: String(r.created_at),
      }));
    },

    async createConsent(consent) {
      await db
        .prepare(
          `INSERT INTO voice_consents (id, workspace_id, user_id, voice_owner_name, authorization_type, document_reference, consent_text_version, accepted, sample_asset_id, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
        )
        .bind(
          consent.id,
          consent.workspaceId,
          consent.userId,
          consent.voiceOwnerName,
          consent.authorizationType,
          consent.documentReference,
          consent.consentTextVersion,
          consent.sampleAssetId,
          consent.createdAt
        )
        .run();
      return consent;
    },

    async listEngines() {
      const { results } = await db.prepare('SELECT * FROM engines').all<Record<string, unknown>>();
      if (!results.length) return DEMO_ENGINES;
      return results.map((r) => ({
        id: String(r.id),
        code: String(r.code),
        name: String(r.name),
        category: String(r.category),
        licenseModel: String(r.license_model),
        licenseScope: r.license_scope as VoiceEngine['licenseScope'],
        adapterType: String(r.adapter_type),
        capabilities: JSON.parse(String(r.capabilities_json)),
        creditCostPerUnit: Number(r.credit_cost_per_unit),
        unitLabel: String(r.unit_label),
        status: r.status as VoiceEngine['status'],
        endpointConfigured: false,
        notes: String(r.notes),
      }));
    },

    async listProjects(workspaceId) {
      const { results } = await db
        .prepare('SELECT * FROM projects WHERE workspace_id = ? ORDER BY updated_at DESC')
        .bind(workspaceId)
        .all<Record<string, unknown>>();
      return results.map((r) => ({
        id: String(r.id),
        workspaceId: String(r.workspace_id),
        module: r.module as StudioProject['module'],
        title: String(r.title),
        description: String(r.description),
        status: r.status as StudioProject['status'],
        priority: r.priority as StudioProject['priority'],
        payload: JSON.parse(String(r.payload_json)),
        isDemo: Number(r.is_demo) === 1,
        createdAt: String(r.created_at),
        updatedAt: String(r.updated_at),
      }));
    },

    async createProject(project) {
      await db
        .prepare(
          `INSERT INTO projects (id, workspace_id, user_id, module, title, description, status, priority, payload_json, is_demo, created_at, updated_at)
           VALUES (?, ?, 'system', ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          project.id,
          project.workspaceId,
          project.module,
          project.title,
          project.description,
          project.status,
          project.priority,
          JSON.stringify(project.payload),
          project.isDemo ? 1 : 0,
          project.createdAt,
          project.updatedAt
        )
        .run();
      return project;
    },

    async updateProject(workspaceId, projectId, patch) {
      const all = await this.listProjects(workspaceId);
      const current = all.find((p) => p.id === projectId);
      if (!current) return null;
      const updated: StudioProject = {
        ...current,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      await db
        .prepare(
          `UPDATE projects SET title = ?, description = ?, status = ?, priority = ?, payload_json = ?, updated_at = ?
           WHERE id = ? AND workspace_id = ?`
        )
        .bind(
          updated.title,
          updated.description,
          updated.status,
          updated.priority,
          JSON.stringify(updated.payload),
          updated.updatedAt,
          projectId,
          workspaceId
        )
        .run();
      return updated;
    },

    async listJobs(workspaceId) {
      const { results } = await db
        .prepare('SELECT * FROM jobs WHERE workspace_id = ? ORDER BY created_at DESC')
        .bind(workspaceId)
        .all<Record<string, unknown>>();
      return results.map((r) => ({
        id: String(r.id),
        workspaceId: String(r.workspace_id),
        projectId: r.project_id ? String(r.project_id) : null,
        module: r.module as StudioJob['module'],
        title: String(r.title),
        engineId: String(r.engine_id),
        status: r.status as JobStatus,
        priority: r.priority as StudioJob['priority'],
        progress: Number(r.progress),
        creditsReserved: Number(r.credits_reserved),
        payload: JSON.parse(String(r.payload_json)),
        statusMessage: String(r.status_message),
        isDemo: Number(r.is_demo) === 1,
        createdAt: String(r.created_at),
        updatedAt: String(r.updated_at),
      }));
    },

    async listAllJobs(limit = 200) {
      const { results } = await db
        .prepare('SELECT * FROM jobs ORDER BY created_at DESC LIMIT ?')
        .bind(Math.max(1, Math.min(500, limit)))
        .all<Record<string, unknown>>();
      return results.map((r) => ({
        id: String(r.id),
        workspaceId: String(r.workspace_id),
        projectId: r.project_id ? String(r.project_id) : null,
        module: r.module as StudioJob['module'],
        title: String(r.title),
        engineId: String(r.engine_id),
        status: r.status as JobStatus,
        priority: r.priority as StudioJob['priority'],
        progress: Number(r.progress),
        creditsReserved: Number(r.credits_reserved),
        payload: JSON.parse(String(r.payload_json)),
        statusMessage: String(r.status_message),
        isDemo: Number(r.is_demo) === 1,
        createdAt: String(r.created_at),
        updatedAt: String(r.updated_at),
      }));
    },

    async getJob(workspaceId, jobId) {
      const all = await this.listJobs(workspaceId);
      return all.find((j) => j.id === jobId) || null;
    },

    async createJob(job) {
      await db
        .prepare(
          `INSERT INTO jobs (id, workspace_id, user_id, project_id, module, title, engine_id, status, priority, progress, credits_reserved, payload_json, status_message, is_demo, created_at, updated_at)
           VALUES (?, ?, 'system', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          job.id,
          job.workspaceId,
          job.projectId,
          job.module,
          job.title,
          job.engineId,
          job.status,
          job.priority,
          job.progress,
          job.creditsReserved,
          JSON.stringify(job.payload),
          job.statusMessage,
          job.isDemo ? 1 : 0,
          job.createdAt,
          job.updatedAt
        )
        .run();
      return job;
    },

    async updateJob(workspaceId, jobId, patch) {
      const current = await this.getJob(workspaceId, jobId);
      if (!current) return null;
      const updated: StudioJob = {
        ...current,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      await db
        .prepare(
          `UPDATE jobs SET status = ?, progress = ?, credits_reserved = ?, status_message = ?, updated_at = ?
           WHERE id = ? AND workspace_id = ?`
        )
        .bind(
          updated.status,
          updated.progress,
          updated.creditsReserved,
          updated.statusMessage,
          updated.updatedAt,
          jobId,
          workspaceId
        )
        .run();
      return updated;
    },

    async listTranscriptions(workspaceId) {
      const { results } = await db
        .prepare('SELECT * FROM transcriptions WHERE workspace_id = ? ORDER BY updated_at DESC')
        .bind(workspaceId)
        .all<Record<string, unknown>>();
      return results.map((r) => ({
        id: String(r.id),
        workspaceId: String(r.workspace_id),
        title: String(r.title),
        language: String(r.language),
        durationSeconds: Number(r.duration_seconds),
        segments: JSON.parse(String(r.segments_json)),
        status: r.status as TranscriptionRecord['status'],
        isDemo: Number(r.is_demo) === 1,
        createdAt: String(r.created_at),
        updatedAt: String(r.updated_at),
      }));
    },

    async updateTranscription(workspaceId, transcriptionId, segments) {
      const now = new Date().toISOString();
      await db
        .prepare('UPDATE transcriptions SET segments_json = ?, updated_at = ? WHERE id = ? AND workspace_id = ?')
        .bind(JSON.stringify(segments), now, transcriptionId, workspaceId)
        .run();
      const all = await this.listTranscriptions(workspaceId);
      return all.find((t) => t.id === transcriptionId) || null;
    },

    async createAudioAsset(asset) {
      await db
        .prepare(
          `INSERT INTO audio_assets (id, workspace_id, user_id, r2_key, file_name, mime_type, size_bytes, duration_seconds, sample_rate_hz, module_origin, status, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          asset.id,
          asset.workspaceId,
          asset.userId,
          asset.r2Key,
          asset.fileName,
          asset.mimeType,
          asset.sizeBytes,
          asset.durationSeconds,
          asset.sampleRateHz,
          asset.moduleOrigin,
          asset.status,
          asset.createdAt
        )
        .run();
      return asset;
    },

    async markAudioAssetUploaded(r2Key, sizeBytes) {
      await db
        .prepare("UPDATE audio_assets SET status = 'uploaded', size_bytes = ? WHERE r2_key = ?")
        .bind(sizeBytes, r2Key)
        .run();
    },
  };
}
