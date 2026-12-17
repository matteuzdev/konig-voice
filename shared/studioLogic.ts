import type {
  CreditSummary,
  JobStatus,
  StudioJob,
  TranscriptionSegment,
  VoiceFilterState,
  VoiceProfile,
} from './types';

export const ALLOWED_MEDIA_MIME_TYPES = new Set([
  'audio/wav',
  'audio/x-wav',
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/aac',
  'audio/ogg',
  'audio/flac',
  'audio/webm',
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);

export const MAX_UPLOAD_BYTES = 150 * 1024 * 1024; // 150 MB

export function formatTimecode(totalSeconds: number): string {
  const safe = Number.isFinite(totalSeconds) && totalSeconds >= 0 ? totalSeconds : 0;
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe - Math.floor(safe)) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

function formatSubtitleClock(totalSeconds: number, separator: ',' | '.'): string {
  const safe = Number.isFinite(totalSeconds) && totalSeconds >= 0 ? totalSeconds : 0;
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  return (
    `${String(hours).padStart(2, '0')}:` +
    `${String(mins).padStart(2, '0')}:` +
    `${String(secs).padStart(2, '0')}${separator}` +
    `${String(Math.min(ms, 999)).padStart(3, '0')}`
  );
}

export function exportTranscription(
  segments: TranscriptionSegment[],
  format: 'srt' | 'vtt' | 'txt' | 'docx-xml',
  title = 'transcricao-konig-voice'
): { content: string; mimeType: string; extension: string } {
  if (format === 'srt') {
    const content = segments
      .map(
        (seg, idx) =>
          `${idx + 1}\n${formatSubtitleClock(seg.startSec, ',')} --> ${formatSubtitleClock(
            seg.endSec,
            ','
          )}\n[${seg.speaker}] ${seg.text}\n`
      )
      .join('\n');
    return { content, mimeType: 'application/x-subrip;charset=utf-8', extension: 'srt' };
  }

  if (format === 'vtt') {
    const body = segments
      .map(
        (seg) =>
          `${formatSubtitleClock(seg.startSec, '.')} --> ${formatSubtitleClock(
            seg.endSec,
            '.'
          )}\n<v ${seg.speaker}>${seg.text}\n`
      )
      .join('\n');
    return { content: `WEBVTT\n\n${body}`, mimeType: 'text/vtt;charset=utf-8', extension: 'vtt' };
  }

  if (format === 'docx-xml') {
    const escapeXml = (str: string) =>
      str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    const paragraphs = segments
      .map(
        (seg) =>
          `<w:p><w:r><w:t>[${escapeXml(formatTimecode(seg.startSec))} · ${escapeXml(
            seg.speaker
          )}] ${escapeXml(seg.text)}</w:t></w:r></w:p>`
      )
      .join('');
    const content = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p><w:r><w:t>${escapeXml(title)} — KONIG Voice / Bravo Labs</w:t></w:r></w:p>
    ${paragraphs}
  </w:body>
</w:document>`;
    return {
      content,
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      extension: 'docx.xml',
    };
  }

  const content = segments
    .map(
      (seg) =>
        `[${formatTimecode(seg.startSec)} - ${formatTimecode(seg.endSec)}] ${seg.speaker} (${Math.round(
          seg.confidence * 100
        )}%): ${seg.text}`
    )
    .join('\n');
  return { content, mimeType: 'text/plain;charset=utf-8', extension: 'txt' };
}

export function filterVoices(voices: VoiceProfile[], filters: VoiceFilterState): VoiceProfile[] {
  const query = filters.search.trim().toLowerCase();
  return voices.filter((voice) => {
    if (filters.onlyFavorites && !voice.isFavorite) return false;
    if (filters.language !== 'todos' && voice.language !== filters.language) return false;
    if (filters.gender !== 'todos' && voice.gender !== filters.gender) return false;
    if (filters.ageGroup !== 'todos' && voice.ageGroup !== filters.ageGroup) return false;
    if (filters.useCase !== 'todos' && voice.useCase !== filters.useCase) return false;
    if (filters.licenseType !== 'todos' && voice.licenseType !== filters.licenseType) return false;
    if (query) {
      const haystack = `${voice.name} ${voice.description} ${voice.accent} ${voice.useCase} ${voice.language}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

const VALID_TRANSITIONS: Record<JobStatus, JobStatus[]> = {
  queued: ['processing', 'canceled', 'awaiting_integration', 'failed'],
  processing: ['done', 'failed', 'canceled', 'queued', 'awaiting_integration'],
  awaiting_integration: ['queued', 'processing', 'canceled'],
  failed: ['queued', 'awaiting_integration', 'canceled'],
  canceled: ['queued', 'awaiting_integration'],
  done: [],
};

export function canTransitionJobStatus(from: JobStatus, to: JobStatus): boolean {
  if (from === to) return true;
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

export type JobAction = 'pause' | 'retry' | 'cancel' | 'resume';

export function computeJobActionResult(
  job: Pick<StudioJob, 'status' | 'progress' | 'creditsReserved'>,
  action: JobAction,
  chatterboxConfigured: boolean
): {
  allowed: boolean;
  nextStatus: JobStatus;
  nextProgress: number;
  refundCredits: boolean;
  statusMessage: string;
} {
  if (action === 'cancel') {
    if (!canTransitionJobStatus(job.status, 'canceled')) {
      return {
        allowed: false,
        nextStatus: job.status,
        nextProgress: job.progress,
        refundCredits: false,
        statusMessage: 'Jobs concluídos não podem ser cancelados.',
      };
    }
    return {
      allowed: true,
      nextStatus: 'canceled',
      nextProgress: job.progress,
      refundCredits: job.creditsReserved > 0,
      statusMessage: 'Job cancelado pelo operador; reserva de créditos estornada.',
    };
  }

  if (action === 'pause') {
    if (job.status !== 'processing' && job.status !== 'queued') {
      return {
        allowed: false,
        nextStatus: job.status,
        nextProgress: job.progress,
        refundCredits: false,
        statusMessage: 'Somente jobs na fila ou em andamento podem ser pausados.',
      };
    }
    return {
      allowed: true,
      nextStatus: 'queued',
      nextProgress: job.progress,
      refundCredits: false,
      statusMessage: 'Execução pausada manualmente na fila Cloudflare Queues.',
    };
  }

  // retry or resume
  const targetStatus: JobStatus = chatterboxConfigured ? 'queued' : 'awaiting_integration';
  if (!canTransitionJobStatus(job.status, targetStatus)) {
    return {
      allowed: false,
      nextStatus: job.status,
      nextProgress: job.progress,
      refundCredits: false,
      statusMessage: 'Transição de estado não permitida para este job.',
    };
  }

  return {
    allowed: true,
    nextStatus: targetStatus,
    nextProgress: action === 'retry' ? 0 : job.progress,
    refundCredits: false,
    statusMessage: chatterboxConfigured
      ? 'Reenfileirado na Cloudflare Queue para despacho ao motor.'
      : 'Aguardando integração: configure CHATTERBOX_API_URL no Worker para inferência GPU.',
  };
}

export function calculateCreditUsagePct(credits: CreditSummary): number {
  if (credits.monthlyLimit <= 0) return 0;
  const pct = Math.round(((credits.usedThisCycle + credits.reserved) / credits.monthlyLimit) * 100);
  return Math.max(0, Math.min(100, pct));
}

export interface CloneQualityChecks {
  hasAudioSample: boolean;
  cleanEnvironment: boolean;
  consistentVolume: boolean;
  minimumDurationMet: boolean;
  consentAccepted: boolean;
  voiceNameValid: boolean;
}

export function calculateCloneReadiness(checks: CloneQualityChecks): {
  ready: boolean;
  completedCount: number;
  totalCount: number;
  missing: string[];
} {
  const entries: Array<[keyof CloneQualityChecks, string]> = [
    ['hasAudioSample', 'Enviar ou gravar amostra de referência'],
    ['cleanEnvironment', 'Confirmar ambiente silencioso sem eco'],
    ['consistentVolume', 'Confirmar volume estável sem saturação'],
    ['minimumDurationMet', 'Duração mínima recomendada de 30 segundos'],
    ['consentAccepted', 'Aceite obrigatório de autorização de uso da voz'],
    ['voiceNameValid', 'Informar nome válido para o perfil de voz'],
  ];

  const missing = entries.filter(([key]) => !checks[key]).map(([, label]) => label);
  const totalCount = entries.length;
  const completedCount = totalCount - missing.length;
  return {
    ready: missing.length === 0,
    completedCount,
    totalCount,
    missing,
  };
}

export function validateAudioUploadMeta(
  fileName: string,
  mimeType: string,
  sizeBytes: number
): { valid: boolean; error?: string; sanitizedFileName?: string } {
  const trimmed = fileName.trim();
  if (!trimmed) {
    return { valid: false, error: 'Nome de arquivo obrigatório.' };
  }
  if (!ALLOWED_MEDIA_MIME_TYPES.has(mimeType.toLowerCase())) {
    return {
      valid: false,
      error: 'Formato não suportado. Envie WAV, MP3, FLAC, OGG, M4A, WEBM ou MP4.',
    };
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_UPLOAD_BYTES) {
    return {
      valid: false,
      error: 'Tamanho inválido. O limite por arquivo no R2 é de 150 MB.',
    };
  }
  const sanitizedFileName = trimmed
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 96);

  return { valid: true, sanitizedFileName: sanitizedFileName || 'audio_sample.wav' };
}
