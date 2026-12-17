import type { CF_KVNamespace, CloudflareEnv } from '../env';
import type { StudioUser, UserRole } from '../../shared/types';

/**
 * KONIG Voice — Bravo Labs
 * Provedor de Autenticação, Gate e Sessões em Cloudflare KV (Bearer Token em memória no cliente).
 *
 * TODO(integration): Para integrar um provedor externo (Cloudflare Access, SSO ou JWT),
 * implemente GateAuthProvider apontando para EXTERNAL_GATE_INTROSPECT_URL e selecione via GATE_AUTH_PROVIDER.
 */

export interface StoredSession {
  user: StudioUser;
  expiresAt: string;
}

export interface SessionIndexEntry {
  sessionKey: string; // hash do token (nunca o token em si)
  userId: string;
  email: string;
  role: UserRole;
  createdAt: string;
  expiresAt: string;
}

export interface GateAuthProvider {
  createSession(user: StudioUser): Promise<{ token: string; expiresAt: string }>;
  verifyBearerToken(authHeader: string | null): Promise<StoredSession | null>;
  revokeBearerToken(authHeader: string | null): Promise<void>;
  listSessions(): Promise<SessionIndexEntry[]>;
  revokeSessionByKey(sessionKey: string): Promise<boolean>;
  revokeUserSessions(userId: string): Promise<number>;
}

const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 horas

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return `pbkdf2_sha256$100000$${toHex(salt)}$${toHex(new Uint8Array(derived))}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2_sha256') return false;
  const iterations = Number(parts[1]);
  const salt = fromHex(parts[2]);
  const expectedHex = parts[3];
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return constantTimeEqual(toHex(new Uint8Array(derived)), expectedHex);
}

async function hashSessionToken(rawToken: string, secret?: string): Promise<string> {
  const data = new TextEncoder().encode(`${secret || 'konig-ephemeral'}:${rawToken}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return toHex(new Uint8Array(digest));
}

const SESSION_INDEX_KEY = 'sessions:index';
const SESSION_INDEX_MAX = 200;

export function createKVGateAuthProvider(kv: CF_KVNamespace, env: CloudflareEnv): GateAuthProvider {
  async function readIndex(): Promise<SessionIndexEntry[]> {
    try {
      const raw = await kv.get(SESSION_INDEX_KEY, 'text');
      if (typeof raw !== 'string') return [];
      const parsed = JSON.parse(raw) as SessionIndexEntry[];
      const now = Date.now();
      return Array.isArray(parsed)
        ? parsed.filter((e) => new Date(e.expiresAt).getTime() > now)
        : [];
    } catch {
      return [];
    }
  }
  async function writeIndex(entries: SessionIndexEntry[]): Promise<void> {
    try {
      await kv.put(SESSION_INDEX_KEY, JSON.stringify(entries.slice(-SESSION_INDEX_MAX)), {
        expirationTtl: SESSION_TTL_SECONDS,
      });
    } catch {
      // Índice é para o superadmin revogar; falha aqui não derruba o login.
    }
  }

  return {
    async createSession(user: StudioUser) {
      const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
      const token = `kv_${toHex(tokenBytes)}`;
      const tokenHash = await hashSessionToken(token, env.SESSION_SECRET);
      const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString();
      const record: StoredSession = { user, expiresAt };
      await kv.put(`session:${tokenHash}`, JSON.stringify(record), {
        expirationTtl: SESSION_TTL_SECONDS,
      });
      const index = await readIndex();
      index.push({
        sessionKey: tokenHash,
        userId: user.id,
        email: user.email,
        role: user.role,
        createdAt: new Date().toISOString(),
        expiresAt,
      });
      await writeIndex(index);
      return { token, expiresAt };
    },

    async verifyBearerToken(authHeader: string | null) {
      if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
      const token = authHeader.slice(7).trim();
      if (!token) return null;
      const tokenHash = await hashSessionToken(token, env.SESSION_SECRET);
      const raw = await kv.get(`session:${tokenHash}`, 'text');
      if (typeof raw !== 'string') return null;
      try {
        const parsed = JSON.parse(raw) as StoredSession;
        if (new Date(parsed.expiresAt).getTime() <= Date.now()) {
          await kv.delete(`session:${tokenHash}`);
          return null;
        }
        return parsed;
      } catch {
        return null;
      }
    },

    async revokeBearerToken(authHeader: string | null) {
      if (!authHeader || !authHeader.startsWith('Bearer ')) return;
      const token = authHeader.slice(7).trim();
      if (!token) return;
      const tokenHash = await hashSessionToken(token, env.SESSION_SECRET);
      await kv.delete(`session:${tokenHash}`);
      const index = await readIndex();
      await writeIndex(index.filter((e) => e.sessionKey !== tokenHash));
    },

    async listSessions() {
      return (await readIndex()).slice().reverse();
    },

    async revokeSessionByKey(sessionKey: string) {
      const index = await readIndex();
      const found = index.some((e) => e.sessionKey === sessionKey);
      await kv.delete(`session:${sessionKey}`);
      await writeIndex(index.filter((e) => e.sessionKey !== sessionKey));
      return found;
    },

    async revokeUserSessions(userId: string) {
      const index = await readIndex();
      const targets = index.filter((e) => e.userId === userId);
      for (const t of targets) {
        await kv.delete(`session:${t.sessionKey}`);
      }
      await writeIndex(index.filter((e) => e.userId !== userId));
      return targets.length;
    },
  };
}

const ROLE_RANK: Record<UserRole, number> = {
  superadmin: 4,
  admin: 3,
  operador: 2,
  cliente: 1,
};

/**
 * Hierarquia de papéis (Sova/ASVS): superadmin acessa tudo; admin acessa o
 * que é de admin/operador/cliente; ninguém abaixo acessa rota de cima.
 * Rota só-superadmin = hasRoleAccess(role, ['superadmin']).
 */
export function hasRoleAccess(userRole: UserRole, allowedRoles: UserRole[]): boolean {
  if (allowedRoles.includes(userRole)) return true;
  const minRank = Math.min(...allowedRoles.map((r) => ROLE_RANK[r]));
  return ROLE_RANK[userRole] > minRank;
}

export function createInMemoryKVNamespace(): CF_KVNamespace {
  const store = new Map<string, { value: string; expiresAtMs?: number }>();
  return {
    async get(key, type) {
      const entry = store.get(key);
      if (!entry) return null;
      if (entry.expiresAtMs && entry.expiresAtMs <= Date.now()) {
        store.delete(key);
        return null;
      }
      if (type === 'json') {
        try {
          return JSON.parse(entry.value) as Record<string, unknown>;
        } catch {
          return null;
        }
      }
      return entry.value;
    },
    async put(key, value, options) {
      const expiresAtMs = options?.expirationTtl
        ? Date.now() + options.expirationTtl * 1000
        : undefined;
      store.set(key, { value, expiresAtMs });
    },
    async delete(key) {
      store.delete(key);
    },
  };
}
