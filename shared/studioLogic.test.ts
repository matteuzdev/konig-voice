import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCloneReadiness,
  calculateCreditUsagePct,
  canTransitionJobStatus,
  computeJobActionResult,
  exportTranscription,
  filterVoices,
  formatTimecode,
  validateAudioUploadMeta,
} from './studioLogic';
import type { VoiceProfile } from './types';

const SAMPLE_VOICES: VoiceProfile[] = [
  {
    id: 'v1',
    workspaceId: 'ws_1',
    name: 'Clara Narrativa',
    origin: 'galeria',
    language: 'pt-BR',
    accent: 'Sudeste Neutro',
    gender: 'feminina',
    ageGroup: 'adulta',
    useCase: 'Audiobook',
    licenseType: 'comercial',
    engineId: 'eng_chatterbox_mit',
    description: 'Dicção limpa para audiolivros e documentários.',
    parameters: { age: 34, pitch: 0, pace: 1.0, emotion: 'serena', accent: 'Sudeste Neutro' },
    waveform: [0.3, 0.7, 0.5],
    sampleDurationSec: 9.2,
    isFavorite: true,
    isDemo: true,
    createdAt: '2026-12-01T10:00:00Z',
  },
  {
    id: 'v2',
    workspaceId: 'ws_1',
    name: 'Henrique Estúdio',
    origin: 'clone',
    language: 'en-US',
    accent: 'General American',
    gender: 'masculina',
    ageGroup: 'madura',
    useCase: 'Dublagem',
    licenseType: 'pessoal',
    engineId: 'eng_chatterbox_mit',
    description: 'Timbre grave para dublagem institucional.',
    parameters: { age: 48, pitch: -2, pace: 0.95, emotion: 'firme', accent: 'General American' },
    waveform: [0.4, 0.8, 0.6],
    sampleDurationSec: 7.5,
    isFavorite: false,
    isDemo: true,
    createdAt: '2026-12-02T10:00:00Z',
  },
];

test('formatTimecode renders mm:ss.d cleanly', () => {
  assert.equal(formatTimecode(0), '00:00.0');
  assert.equal(formatTimecode(65.4), '01:05.4');
  assert.equal(formatTimecode(-5), '00:00.0');
});

test('filterVoices combines search, language, license, and favorite filters', () => {
  const base = {
    search: '',
    language: 'todos',
    gender: 'todos',
    ageGroup: 'todos',
    useCase: 'todos',
    licenseType: 'todos',
    onlyFavorites: false,
  };
  assert.equal(filterVoices(SAMPLE_VOICES, base).length, 2);
  assert.equal(filterVoices(SAMPLE_VOICES, { ...base, onlyFavorites: true }).length, 1);
  assert.equal(filterVoices(SAMPLE_VOICES, { ...base, language: 'en-US' })[0]?.id, 'v2');
  assert.equal(filterVoices(SAMPLE_VOICES, { ...base, search: 'audiolivros' })[0]?.id, 'v1');
  assert.equal(filterVoices(SAMPLE_VOICES, { ...base, licenseType: 'comercial', gender: 'masculina' }).length, 0);
});

test('job state machine blocks invalid transitions and respects chatterbox integration flag', () => {
  assert.equal(canTransitionJobStatus('queued', 'processing'), true);
  assert.equal(canTransitionJobStatus('done', 'canceled'), false);

  const cancelDone = computeJobActionResult(
    { status: 'done', progress: 100, creditsReserved: 0 },
    'cancel',
    false
  );
  assert.equal(cancelDone.allowed, false);

  const cancelQueued = computeJobActionResult(
    { status: 'awaiting_integration', progress: 0, creditsReserved: 120 },
    'cancel',
    false
  );
  assert.equal(cancelQueued.allowed, true);
  assert.equal(cancelQueued.nextStatus, 'canceled');
  assert.equal(cancelQueued.refundCredits, true);

  const retryWithoutGpu = computeJobActionResult(
    { status: 'failed', progress: 35, creditsReserved: 0 },
    'retry',
    false
  );
  assert.equal(retryWithoutGpu.allowed, true);
  assert.equal(retryWithoutGpu.nextStatus, 'awaiting_integration');

  const retryWithGpu = computeJobActionResult(
    { status: 'failed', progress: 35, creditsReserved: 0 },
    'retry',
    true
  );
  assert.equal(retryWithGpu.allowed, true);
  assert.equal(retryWithGpu.nextStatus, 'queued');
});

test('exportTranscription formats SRT, VTT, TXT, and DOCX XML', () => {
  const segments = [
    { id: 's1', speaker: 'Locutor 1', startSec: 1.25, endSec: 4.5, confidence: 0.96, text: 'Olá estúdio.' },
  ];
  const srt = exportTranscription(segments, 'srt');
  assert.ok(srt.content.includes('00:00:01,250 --> 00:00:04,500'));
  assert.ok(srt.content.includes('[Locutor 1] Olá estúdio.'));

  const vtt = exportTranscription(segments, 'vtt');
  assert.ok(vtt.content.startsWith('WEBVTT'));
  assert.ok(vtt.content.includes('<v Locutor 1>Olá estúdio.'));

  const txt = exportTranscription(segments, 'txt');
  assert.ok(txt.content.includes('Locutor 1 (96%): Olá estúdio.'));

  const docx = exportTranscription(segments, 'docx-xml', 'Roteiro <Demo>');
  assert.ok(docx.content.includes('Roteiro &lt;Demo&gt;'));
});

test('clone readiness requires all quality checks and mandatory consent', () => {
  const incomplete = calculateCloneReadiness({
    hasAudioSample: true,
    cleanEnvironment: true,
    consistentVolume: true,
    minimumDurationMet: true,
    consentAccepted: false,
    voiceNameValid: true,
  });
  assert.equal(incomplete.ready, false);
  assert.equal(incomplete.completedCount, 5);
  assert.equal(incomplete.missing.length, 1);

  const ready = calculateCloneReadiness({
    hasAudioSample: true,
    cleanEnvironment: true,
    consistentVolume: true,
    minimumDurationMet: true,
    consentAccepted: true,
    voiceNameValid: true,
  });
  assert.equal(ready.ready, true);
});

test('credit usage percentage and audio upload validation', () => {
  assert.equal(
    calculateCreditUsagePct({ balance: 15000, monthlyLimit: 25000, usedThisCycle: 8000, reserved: 2000 }),
    40
  );
  assert.equal(validateAudioUploadMeta('amostra voz 01.wav', 'audio/wav', 2048).valid, true);
  assert.equal(validateAudioUploadMeta('script.exe', 'application/x-msdownload', 1024).valid, false);
  assert.equal(validateAudioUploadMeta('enorme.wav', 'audio/wav', 200 * 1024 * 1024).valid, false);
});
