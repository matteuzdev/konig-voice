-- ============================================================================
-- KONIG Voice — Bravo Labs
-- Migration 0001: Schema relacional inicial para Cloudflare D1 (SQLite)
-- ============================================================================

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('superadmin', 'admin', 'operador', 'cliente')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'pending')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS workspaces (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  license_type TEXT NOT NULL CHECK (license_type IN ('pessoal', 'comercial')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused')),
  monthly_credit_limit INTEGER NOT NULL DEFAULT 10000,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS workspace_members (
  workspace_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('superadmin', 'admin', 'operador', 'cliente')),
  joined_at TEXT NOT NULL,
  PRIMARY KEY (workspace_id, user_id),
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS invite_licenses (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  license_type TEXT NOT NULL CHECK (license_type IN ('pessoal', 'comercial')),
  granted_role TEXT NOT NULL CHECK (granted_role IN ('admin', 'operador', 'cliente')),
  credit_grant INTEGER NOT NULL DEFAULT 5000,
  max_uses INTEGER NOT NULL DEFAULT 1,
  used_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'exhausted', 'revoked')),
  expires_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS access_requests (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  organization TEXT NOT NULL,
  use_case TEXT NOT NULL,
  responsible_use_accepted INTEGER NOT NULL CHECK (responsible_use_accepted IN (0, 1)),
  status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'reviewing', 'approved', 'declined')),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS voice_consents (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  voice_owner_name TEXT NOT NULL,
  authorization_type TEXT NOT NULL CHECK (authorization_type IN ('propria', 'terceiro_autorizado')),
  document_reference TEXT,
  consent_text_version TEXT NOT NULL,
  accepted INTEGER NOT NULL CHECK (accepted = 1),
  sample_asset_id TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS engines (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  license_model TEXT NOT NULL,
  license_scope TEXT NOT NULL CHECK (license_scope IN ('pessoal', 'comercial', 'ambas')),
  adapter_type TEXT NOT NULL,
  capabilities_json TEXT NOT NULL,
  credit_cost_per_unit INTEGER NOT NULL DEFAULT 10,
  unit_label TEXT NOT NULL DEFAULT 'minuto',
  status TEXT NOT NULL CHECK (status IN ('awaiting_integration', 'ready', 'maintenance')),
  notes TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audio_assets (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  r2_key TEXT NOT NULL UNIQUE,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  duration_seconds REAL NOT NULL DEFAULT 0,
  sample_rate_hz INTEGER NOT NULL DEFAULT 48000,
  module_origin TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending_upload', 'uploaded', 'deleted')),
  created_at TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS voices (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  name TEXT NOT NULL,
  origin TEXT NOT NULL CHECK (origin IN ('galeria', 'clone', 'design')),
  language TEXT NOT NULL,
  accent TEXT NOT NULL,
  gender TEXT NOT NULL CHECK (gender IN ('feminina', 'masculina', 'neutra')),
  age_group TEXT NOT NULL CHECK (age_group IN ('jovem', 'adulta', 'madura')),
  use_case TEXT NOT NULL,
  license_type TEXT NOT NULL CHECK (license_type IN ('pessoal', 'comercial')),
  engine_id TEXT NOT NULL,
  description TEXT NOT NULL,
  parameters_json TEXT NOT NULL,
  waveform_json TEXT NOT NULL,
  sample_duration_sec REAL NOT NULL DEFAULT 8.4,
  is_favorite INTEGER NOT NULL DEFAULT 0 CHECK (is_favorite IN (0, 1)),
  consent_id TEXT,
  r2_sample_key TEXT,
  is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
  created_at TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE,
  FOREIGN KEY (engine_id) REFERENCES engines(id)
);

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  module TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('rascunho', 'em_fila', 'em_producao', 'concluido', 'aguardando_integracao')),
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('baixa', 'normal', 'alta')),
  payload_json TEXT NOT NULL,
  is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS transcriptions (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  project_id TEXT,
  title TEXT NOT NULL,
  language TEXT NOT NULL,
  duration_seconds REAL NOT NULL DEFAULT 0,
  segments_json TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('draft', 'ready', 'awaiting_integration')),
  is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  project_id TEXT,
  module TEXT NOT NULL,
  title TEXT NOT NULL,
  engine_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('queued', 'processing', 'done', 'failed', 'canceled', 'awaiting_integration')),
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('baixa', 'normal', 'alta')),
  progress INTEGER NOT NULL DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),
  credits_reserved INTEGER NOT NULL DEFAULT 0,
  payload_json TEXT NOT NULL,
  status_message TEXT NOT NULL,
  is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE,
  FOREIGN KEY (engine_id) REFERENCES engines(id)
);

CREATE TABLE IF NOT EXISTS credit_ledger (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  user_id TEXT,
  job_id TEXT,
  entry_type TEXT NOT NULL CHECK (entry_type IN ('grant', 'reserve', 'debit', 'refund')),
  amount INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
);

-- Auditoria de acesso/ações do superadmin (Sova/ASVS): quem fez o quê, quando.
CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL,
  actor_email TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  detail TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log(created_at);
CREATE INDEX IF NOT EXISTS idx_voices_workspace ON voices(workspace_id);
CREATE INDEX IF NOT EXISTS idx_projects_workspace ON projects(workspace_id);
CREATE INDEX IF NOT EXISTS idx_jobs_workspace_status ON jobs(workspace_id, status);
CREATE INDEX IF NOT EXISTS idx_ledger_workspace_created ON credit_ledger(workspace_id, created_at);
CREATE INDEX IF NOT EXISTS idx_consents_workspace ON voice_consents(workspace_id);
