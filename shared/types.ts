/**
 * KONIG Voice — Bravo Labs
 * Contratos compartilhados entre Front-End (Cloudflare Pages) e Back-End (Workers / D1 / R2 / KV / Queues).
 */

export type ModuleId =
  | 'dashboard'
  | 'voice-clone'
  | 'voice-design'
  | 'dubbing'
  | 'stories'
  | 'audiobook'
  | 'transcription'
  | 'voice-gallery'
  | 'projects-queue'
  | 'engines-licenses'
  | 'audio-tools'
  | 'access-gate'
  | 'superadmin';

// Hierarquia: superadmin (dono) > admin > operador > cliente.
// Só o superadmin convida/cria admin; ninguém convida superadmin.
export type UserRole = 'superadmin' | 'admin' | 'operador' | 'cliente';
export type LicenseType = 'pessoal' | 'comercial';
export type JobStatus =
  | 'queued'
  | 'processing'
  | 'done'
  | 'failed'
  | 'canceled'
  | 'awaiting_integration';
export type JobPriority = 'baixa' | 'normal' | 'alta';
export type ProjectStatus =
  | 'rascunho'
  | 'em_fila'
  | 'em_producao'
  | 'concluido'
  | 'aguardando_integracao';

export interface StudioUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  workspaceId: string;
  workspaceName: string;
  licenseType: LicenseType;
  isDemoSession: boolean;
}

export interface AuthSessionResponse {
  token: string;
  expiresAt: string;
  user: StudioUser;
  credits: CreditSummary;
  bootstrapRequired?: boolean;
}

export interface CreditSummary {
  balance: number;
  monthlyLimit: number;
  usedThisCycle: number;
  reserved: number;
}

export interface CreditLedgerEntry {
  id: string;
  workspaceId: string;
  jobId: string | null;
  entryType: 'grant' | 'reserve' | 'debit' | 'refund';
  amount: number;
  balanceAfter: number;
  reason: string;
  createdAt: string;
}

export interface VoiceParameters {
  age: number; // 18 - 75
  pitch: number; // -12 a +12 semitons
  pace: number; // 0.7 a 1.4x
  emotion: string;
  accent: string;
}

export interface VoiceProfile {
  id: string;
  workspaceId: string;
  name: string;
  origin: 'galeria' | 'clone' | 'design';
  language: string;
  accent: string;
  gender: 'feminina' | 'masculina' | 'neutra';
  ageGroup: 'jovem' | 'adulta' | 'madura';
  useCase: string;
  licenseType: LicenseType;
  engineId: string;
  description: string;
  parameters: VoiceParameters;
  waveform: number[];
  sampleDurationSec: number;
  isFavorite: boolean;
  consentId?: string | null;
  r2SampleKey?: string | null;
  isDemo: boolean;
  createdAt: string;
}

export interface VoiceConsentRecord {
  id: string;
  workspaceId: string;
  userId: string;
  voiceOwnerName: string;
  authorizationType: 'propria' | 'terceiro_autorizado';
  documentReference: string;
  consentTextVersion: string;
  accepted: boolean;
  sampleAssetId: string | null;
  createdAt: string;
}

export interface VoiceEngine {
  id: string;
  code: string;
  name: string;
  category: string;
  licenseModel: string;
  licenseScope: 'pessoal' | 'comercial' | 'ambas';
  adapterType: string;
  capabilities: string[];
  creditCostPerUnit: number;
  unitLabel: string;
  status: 'awaiting_integration' | 'ready' | 'maintenance';
  endpointConfigured: boolean;
  notes: string;
}

export interface StudioProject {
  id: string;
  workspaceId: string;
  module: ModuleId;
  title: string;
  description: string;
  status: ProjectStatus;
  priority: JobPriority;
  payload: Record<string, unknown>;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StudioJob {
  id: string;
  workspaceId: string;
  projectId: string | null;
  module: ModuleId;
  title: string;
  engineId: string;
  status: JobStatus;
  priority: JobPriority;
  progress: number;
  creditsReserved: number;
  payload: Record<string, unknown>;
  statusMessage: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DubbingSegment {
  id: string;
  speaker: string;
  startSec: number;
  endSec: number;
  sourceText: string;
  translatedText: string;
  voiceId: string;
}

export interface StoryLine {
  id: string;
  scene: string;
  character: string;
  voiceId: string;
  emotion: 'neutro' | 'tenso' | 'caloroso' | 'entusiasmado' | 'melancolico' | 'firme';
  text: string;
  pauseMs: number;
}

export interface AudiobookChapter {
  id: string;
  number: number;
  title: string;
  wordCount: number;
  estimatedMinutes: number;
  status: JobStatus;
  progress: number;
  textExcerpt: string;
}

export interface PronunciationEntry {
  id: string;
  term: string;
  phonetic: string;
  notes: string;
}

export interface TranscriptionSegment {
  id: string;
  speaker: string;
  startSec: number;
  endSec: number;
  confidence: number; // 0..1
  text: string;
}

export interface TranscriptionRecord {
  id: string;
  workspaceId: string;
  title: string;
  language: string;
  durationSeconds: number;
  segments: TranscriptionSegment[];
  status: 'draft' | 'ready' | 'awaiting_integration';
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SignedUploadTicket {
  assetId: string;
  r2Key: string;
  uploadUrl: string;
  downloadUrl: string;
  expiresAt: string;
  maxBytes: number;
  storageMode: 'cloudflare_r2' | 'preview_memory_r2';
}

export interface DashboardSummary {
  credits: CreditSummary;
  queueCounts: {
    total: number;
    queued: number;
    processing: number;
    awaitingIntegration: number;
    done: number;
    failed: number;
    canceled: number;
  };
  recentJobs: StudioJob[];
  voicesCount: number;
  projectsCount: number;
  runtimeMode: 'cloudflare_edge' | 'preview_memory_bridge';
  chatterboxConfigured: boolean;
}

export interface AdminUserSummary {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  status: 'active' | 'suspended' | 'pending';
  workspaceId: string;
  workspaceName: string;
  licenseType: LicenseType;
  createdAt: string;
}

export interface InviteSummary {
  id: string;
  code: string;
  label: string;
  licenseType: LicenseType;
  grantedRole: Exclude<UserRole, 'superadmin'>;
  creditGrant: number;
  maxUses: number;
  usedCount: number;
  status: 'active' | 'exhausted' | 'revoked';
  expiresAt: string | null;
}

export interface AuditEntry {
  id: string;
  actorId: string;
  actorEmail: string;
  action: string;
  target: string;
  detail: string;
  createdAt: string;
}

export interface SessionSummary {
  sessionKey: string;
  userId: string;
  email: string;
  role: UserRole;
  createdAt: string;
  expiresAt: string;
}

export interface VoiceFilterState {
  search: string;
  language: string;
  gender: string;
  ageGroup: string;
  useCase: string;
  licenseType: string;
  onlyFavorites: boolean;
}
