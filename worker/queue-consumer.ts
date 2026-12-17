import type { CloudflareEnv, QueueJobMessage } from '../backend/env';
import { chatterboxAdapter } from '../backend/adapters/chatterboxAdapter';
import { createD1StudioRepository } from '../backend/repository/studioRepository';

/**
 * KONIG Voice — Bravo Labs
 * Worker Consumidor de Cloudflare Queues (`konig-voice-jobs`).
 * Despacha jobs enfileirados para o adaptador HTTP Chatterbox (MIT) em serviço de GPU externo
 * e atualiza o estado no Cloudflare D1 de forma honesta.
 */

interface MessageBatch<T> {
  messages: Array<{
    body: T;
    ack(): void;
    retry(): void;
  }>;
}

export default {
  async queue(batch: MessageBatch<QueueJobMessage>, env: CloudflareEnv): Promise<void> {
    if (!env.DB) {
      throw new Error('Binding D1 (DB) ausente no Worker consumidor.');
    }
    const repo = createD1StudioRepository(env.DB);

    for (const msg of batch.messages) {
      const { jobId, workspaceId, module, engineId } = msg.body;
      const job = await repo.getJob(workspaceId, jobId);
      if (!job || job.status === 'canceled' || job.status === 'done') {
        msg.ack();
        continue;
      }

      const dispatch = await chatterboxAdapter.dispatchJob(env, {
        jobId,
        workspaceId,
        module,
        engineId,
        payload: job.payload,
      });

      await repo.updateJob(workspaceId, jobId, {
        status: dispatch.status,
        progress: dispatch.status === 'processing' ? 20 : job.progress,
        statusMessage: dispatch.message,
      });

      if (dispatch.status === 'failed') {
        msg.retry();
      } else {
        msg.ack();
      }
    }
  },
};
