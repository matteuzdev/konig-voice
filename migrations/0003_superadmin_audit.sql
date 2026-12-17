-- ============================================================================
-- KONIG Voice — Bravo Labs
-- Migration 0003: papel superadmin (dono) + auditoria de acesso
-- Só o superadmin convida/cria admin; admin comum não cria admin;
-- ninguém convida superadmin. Bootstrap inicial cria o superadmin e fecha.
-- ============================================================================

PRAGMA foreign_keys = OFF;

-- users: amplia o CHECK de role para incluir 'superadmin' (recria a tabela).
CREATE TABLE users_new (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('superadmin', 'admin', 'operador', 'cliente')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'pending')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
INSERT INTO users_new (id, email, name, password_hash, role, status, created_at, updated_at)
  SELECT id, email, name, password_hash, role, status, created_at, updated_at FROM users;
DROP TABLE users;
ALTER TABLE users_new RENAME TO users;

-- workspace_members: mesmo CHECK ampliado.
CREATE TABLE workspace_members_new (
  workspace_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('superadmin', 'admin', 'operador', 'cliente')),
  joined_at TEXT NOT NULL,
  PRIMARY KEY (workspace_id, user_id),
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
INSERT INTO workspace_members_new (workspace_id, user_id, role, joined_at)
  SELECT workspace_id, user_id, role, joined_at FROM workspace_members;
DROP TABLE workspace_members;
ALTER TABLE workspace_members_new RENAME TO workspace_members;

-- Auditoria de acesso/ações do superadmin (quem fez o quê, quando).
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

PRAGMA foreign_keys = ON;
