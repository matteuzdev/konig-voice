/**
 * KONIG Voice — Bravo Labs
 * Interfaces estruturais compatíveis com Cloudflare Workers / Pages Functions
 * (D1, R2, KV e Queues), sem depender de SDKs proprietários externos.
 */

export interface CF_D1PreparedStatement {
  bind(...values: unknown[]): CF_D1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[]; success: boolean }>;
  run(): Promise<{ success: boolean; meta?: { changes?: number } }>;
}

export interface CF_D1Database {
  prepare(query: string): CF_D1PreparedStatement;
}

export interface CF_R2ObjectBody {
  key: string;
  size: number;
  httpMetadata?: { contentType?: string };
  arrayBuffer(): Promise<ArrayBuffer>;
}

export interface CF_R2Bucket {
  put(
    key: string,
    value: ArrayBuffer | Uint8Array | string | ReadableStream | null,
    options?: { httpMetadata?: { contentType?: string }; customMetadata?: Record<string, string> }
  ): Promise<{ key: string; size: number }>;
  get(key: string): Promise<CF_R2ObjectBody | null>;
  head(key: string): Promise<{ key: string; size: number; httpMetadata?: { contentType?: string } } | null>;
  delete(key: string): Promise<void>;
}

export interface CF_KVNamespace {
  get(key: string, type?: 'text' | 'json'): Promise<string | Record<string, unknown> | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface QueueJobMessage {
  jobId: string;
  workspaceId: string;
  module: string;
  engineId: string;
  enqueuedAt: string;
}

export interface CF_Queue<Body = QueueJobMessage> {
  send(message: Body): Promise<void>;
}

export interface CloudflareEnv {
  DB?: CF_D1Database;
  AUDIO_BUCKET?: CF_R2Bucket;
  SESSION_KV?: CF_KVNamespace;
  VOICE_JOBS_QUEUE?: CF_Queue<QueueJobMessage>;

  APP_ENV?: string;
  APP_URL?: string;
  GATE_AUTH_PROVIDER?: string;
  EXTERNAL_GATE_INTROSPECT_URL?: string;
  SESSION_SECRET?: string;
  R2_SIGNING_SECRET?: string;
  R2_SIGNED_URL_TTL_SECONDS?: string;
  ADMIN_BOOTSTRAP_PASSCODE?: string;

  CHATTERBOX_API_URL?: string;
  CHATTERBOX_API_KEY?: string;
  CHATTERBOX_TIMEOUT_MS?: string;
}
