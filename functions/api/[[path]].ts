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
  try {
    const runtime = createCloudflareRuntimeContext(context.env);
    return await handleApiRequest(context.request, context.env, runtime);
  } catch (err) {
    // Nunca devolver 1101 cru: erro vira JSON legível (sem segredo/stack).
    console.error('konig-voice api error', err instanceof Error ? err.message : String(err));
    return new Response(
      JSON.stringify({
        error: 'Erro interno da API. Tente de novo; se persistir, avise o superadmin.',
        code: 'INTERNAL_ERROR',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } }
    );
  }
}
