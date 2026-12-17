import type { CloudflareEnv } from '../env';

/**
 * KONIG Voice — Bravo Labs
 * Adaptador HTTP genérico de inferência de voz com implementação dedicada para
 * Chatterbox (Licença MIT) rodando em serviço externo de GPU fora do Cloudflare Worker.
 *
 * IMPORTANTE: Nunca simula áudio sintetizado real quando CHATTERBOX_API_URL não está configurado.
 */

export interface InferenceDispatchRequest {
  jobId: string;
  workspaceId: string;
  module: string;
  engineId: string;
  payload: Record<string, unknown>;
}

export interface InferenceDispatchResult {
  dispatched: boolean;
  status: 'processing' | 'awaiting_integration' | 'failed';
  externalJobId?: string;
  message: string;
}

export interface VoiceEngineAdapter {
  readonly code: string;
  readonly license: string;
  isConfigured(env: CloudflareEnv): boolean;
  healthCheck(env: CloudflareEnv): Promise<{ ok: boolean; status: 'ready' | 'awaiting_integration' | 'unreachable'; detail: string }>;
  dispatchJob(env: CloudflareEnv, req: InferenceDispatchRequest): Promise<InferenceDispatchResult>;
}

function validateExternalInferenceUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export class ChatterboxHttpAdapter implements VoiceEngineAdapter {
  readonly code = 'chatterbox-mit-http';
  readonly license = 'MIT';

  isConfigured(env: CloudflareEnv): boolean {
    const raw = env.CHATTERBOX_API_URL?.trim();
    if (!raw) return false;
    return validateExternalInferenceUrl(raw) !== null;
  }

  async healthCheck(
    env: CloudflareEnv
  ): Promise<{ ok: boolean; status: 'ready' | 'awaiting_integration' | 'unreachable'; detail: string }> {
    if (!this.isConfigured(env)) {
      return {
        ok: false,
        status: 'awaiting_integration',
        detail:
          'Serviço GPU Chatterbox (MIT) ainda não conectado. Configure CHATTERBOX_API_URL e CHATTERBOX_API_KEY via Wrangler.',
      };
    }

    const baseUrl = validateExternalInferenceUrl(env.CHATTERBOX_API_URL!)!;
    const timeoutMs = Number(env.CHATTERBOX_TIMEOUT_MS || 8000);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (env.CHATTERBOX_API_KEY) {
        headers.Authorization = `Bearer ${env.CHATTERBOX_API_KEY}`;
      }
      const res = await fetch(new URL('/health', baseUrl).toString(), {
        method: 'GET',
        headers,
        signal: controller.signal,
      });
      if (!res.ok) {
        return {
          ok: false,
          status: 'unreachable',
          detail: `Endpoint Chatterbox respondeu HTTP ${res.status}.`,
        };
      }
      return {
        ok: true,
        status: 'ready',
        detail: 'Serviço GPU Chatterbox (MIT) conectado e pronto para inferência.',
      };
    } catch {
      return {
        ok: false,
        status: 'unreachable',
        detail: 'Não foi possível alcançar o serviço externo Chatterbox (verifique rede/endpoint GPU).',
      };
    } finally {
      clearTimeout(timer);
    }
  }

  async dispatchJob(
    env: CloudflareEnv,
    req: InferenceDispatchRequest
  ): Promise<InferenceDispatchResult> {
    if (!this.isConfigured(env)) {
      return {
        dispatched: false,
        status: 'awaiting_integration',
        message:
          'Aguardando integração: adaptador HTTP Chatterbox (MIT) pronto, mas CHATTERBOX_API_URL não está configurado neste ambiente.',
      };
    }

    const baseUrl = validateExternalInferenceUrl(env.CHATTERBOX_API_URL!)!;
    const timeoutMs = Number(env.CHATTERBOX_TIMEOUT_MS || 30000);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      };
      if (env.CHATTERBOX_API_KEY) {
        headers.Authorization = `Bearer ${env.CHATTERBOX_API_KEY}`;
      }

      // TODO(integration): Ajuste o caminho exato (/v1/jobs ou /v1/tts) conforme o serviço HTTP Chatterbox implantado na sua infraestrutura de GPU.
      const res = await fetch(new URL('/v1/jobs', baseUrl).toString(), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          job_id: req.jobId,
          workspace_id: req.workspaceId,
          module: req.module,
          engine: this.code,
          payload: req.payload,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        return {
          dispatched: false,
          status: 'failed',
          message: `Falha ao despachar para o serviço GPU Chatterbox (HTTP ${res.status}).`,
        };
      }

      const data = (await res.json().catch(() => ({}))) as { external_job_id?: string };
      return {
        dispatched: true,
        status: 'processing',
        externalJobId: data.external_job_id || req.jobId,
        message: 'Despachado para o serviço externo GPU Chatterbox (MIT).',
      };
    } catch {
      return {
        dispatched: false,
        status: 'failed',
        message: 'Erro de conexão com o serviço externo GPU Chatterbox.',
      };
    } finally {
      clearTimeout(timer);
    }
  }
}

export const chatterboxAdapter = new ChatterboxHttpAdapter();
