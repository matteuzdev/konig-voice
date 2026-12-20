import type { CF_R2Bucket, CloudflareEnv } from '../env';

/**
 * KONIG Voice — Bravo Labs
 * Camada de armazenamento de áudio em Cloudflare R2 com geração e verificação
 * de URLs assinadas HMAC-SHA256 via Web Crypto API (100% compatível com Workers).
 */

// Workers proíbe random/async/timeout no escopo global: gerar só dentro do handler.
let fallbackDevSecretBytes: Uint8Array | null = null;
function getFallbackDevSecretBytes(): Uint8Array {
  fallbackDevSecretBytes ??= crypto.getRandomValues(new Uint8Array(32));
  return fallbackDevSecretBytes;
}

async function getSigningKey(secret?: string): Promise<CryptoKey> {
  const keyBytes =
    secret && secret.trim().length >= 16
      ? new TextEncoder().encode(secret.trim())
      : getFallbackDevSecretBytes();
  return crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
    'verify',
  ]);
}

function toBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export async function signR2Action(
  env: CloudflareEnv,
  action: 'PUT' | 'GET',
  r2Key: string,
  expiresEpochSec: number
): Promise<string> {
  const key = await getSigningKey(env.R2_SIGNING_SECRET || env.SESSION_SECRET);
  const payload = `${action}:${r2Key}:${expiresEpochSec}`;
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return toBase64Url(sig);
}

export async function verifyR2Signature(
  env: CloudflareEnv,
  action: 'PUT' | 'GET',
  r2Key: string,
  expiresEpochSec: number,
  signature: string
): Promise<boolean> {
  if (!Number.isFinite(expiresEpochSec) || expiresEpochSec < Math.floor(Date.now() / 1000)) {
    return false;
  }
  const expected = await signR2Action(env, action, r2Key, expiresEpochSec);
  if (expected.length !== signature.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
  }
  return diff === 0;
}

export function buildSafeR2Key(workspaceId: string, moduleName: string, assetId: string, fileName: string): string {
  const cleanWorkspace = workspaceId.replace(/[^a-zA-Z0-9_-]/g, '');
  const cleanModule = moduleName.replace(/[^a-zA-Z0-9_-]/g, '');
  const cleanAsset = assetId.replace(/[^a-zA-Z0-9_-]/g, '');
  const cleanFile = fileName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
  return `workspaces/${cleanWorkspace}/${cleanModule}/${cleanAsset}-${cleanFile}`;
}

export function createInMemoryR2Bucket(): CF_R2Bucket {
  const store = new Map<string, { data: Uint8Array; contentType?: string }>();
  return {
    async put(key, value, options) {
      let bytes: Uint8Array;
      if (value instanceof ArrayBuffer) {
        bytes = new Uint8Array(value);
      } else if (value instanceof Uint8Array) {
        bytes = value;
      } else if (typeof value === 'string') {
        bytes = new TextEncoder().encode(value);
      } else if (value && typeof (value as ReadableStream).getReader === 'function') {
        const reader = (value as ReadableStream<Uint8Array>).getReader();
        const chunks: Uint8Array[] = [];
        let total = 0;
        while (true) {
          const { done, value: chunk } = await reader.read();
          if (done) break;
          if (chunk) {
            chunks.push(chunk);
            total += chunk.byteLength;
          }
        }
        bytes = new Uint8Array(total);
        let offset = 0;
        for (const chunk of chunks) {
          bytes.set(chunk, offset);
          offset += chunk.byteLength;
        }
      } else {
        bytes = new Uint8Array(0);
      }
      store.set(key, { data: bytes, contentType: options?.httpMetadata?.contentType });
      return { key, size: bytes.byteLength };
    },
    async get(key) {
      const found = store.get(key);
      if (!found) return null;
      return {
        key,
        size: found.data.byteLength,
        httpMetadata: found.contentType ? { contentType: found.contentType } : undefined,
        async arrayBuffer() {
          return found.data.slice().buffer;
        },
      };
    },
    async head(key) {
      const found = store.get(key);
      if (!found) return null;
      return {
        key,
        size: found.data.byteLength,
        httpMetadata: found.contentType ? { contentType: found.contentType } : undefined,
      };
    },
    async delete(key) {
      store.delete(key);
    },
  };
}
