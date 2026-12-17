import type { CloudflareEnv } from '../../backend/env';
import {
  createCloudflareRuntimeContext,
  handleApiRequest,
} from '../../backend/api/router';

/**
 * KONIG Voice — Bravo Labs
 * Entrypoint oficial Cloudflare Pages Functions para todas as rotas `/api/*`.
 * Em produção, recebe automaticamente os bindings configurados em `wrangler.toml`:
 *   DB (D1), AUDIO_BUCKET (R2), SESSION_KV (KV) e VOICE_JOBS_QUEUE (Queues).
 */

interface PagesFunctionContext {
  request: Request;
  env: CloudflareEnv;
}

export async function onRequest(context: PagesFunctionContext): Promise<Response> {
  const runtime = createCloudflareRuntimeContext(context.env);
  return handleApiRequest(context.request, context.env, runtime);
}
