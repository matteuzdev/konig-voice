import type {
  AudiobookChapter,
  CreditLedgerEntry,
  DubbingSegment,
  PronunciationEntry,
  StoryLine,
  StudioJob,
  StudioProject,
  TranscriptionRecord,
  VoiceConsentRecord,
  VoiceEngine,
  VoiceProfile,
} from '../../shared/types';

/**
 * KONIG Voice — Bravo Labs
 * Dados fictícios de DEMONSTRAÇÃO claramente marcados (`isDemo: true`).
 * Usados para popular o Preview e como referência para `migrations/0002_seed_demo.sql`.
 */

export const DEMO_WORKSPACE_ID = 'ws_bravo_demo';

export interface InviteLicenseRecord {
  id: string;
  code: string;
  label: string;
  licenseType: 'pessoal' | 'comercial';
  grantedRole: 'admin' | 'operador' | 'cliente';
  creditGrant: number;
  maxUses: number;
  usedCount: number;
  status: 'active' | 'exhausted' | 'revoked';
  expiresAt: string | null;
}

export interface AccessRequestRecord {
  id: string;
  name: string;
  email: string;
  organization: string;
  useCase: string;
  responsibleUseAccepted: boolean;
  status: 'received' | 'reviewing' | 'approved' | 'declined';
  createdAt: string;
}

export interface AudioAssetRecord {
  id: string;
  workspaceId: string;
  userId: string;
  r2Key: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  durationSeconds: number;
  sampleRateHz: number;
  moduleOrigin: string;
  status: 'pending_upload' | 'uploaded' | 'deleted';
  createdAt: string;
}

export interface StoredUserRecord {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  role: 'admin' | 'operador' | 'cliente';
  workspaceId: string;
  workspaceName: string;
  licenseType: 'pessoal' | 'comercial';
  status: 'active' | 'suspended' | 'pending';
  createdAt: string;
}

export const DEMO_INVITE_LICENSES: InviteLicenseRecord[] = [
  {
    id: 'inv_demo_comercial',
    code: 'KONIG-BRAVO-2026',
    label: 'Convite Comercial de Demonstração',
    licenseType: 'comercial',
    grantedRole: 'operador',
    creditGrant: 12000,
    maxUses: 100,
    usedCount: 1,
    status: 'active',
    expiresAt: '2027-12-31T23:59:59.000Z',
  },
  {
    id: 'inv_demo_pessoal',
    code: 'KONIG-STUDIO-TEST',
    label: 'Convite Pessoal de Avaliação',
    licenseType: 'pessoal',
    grantedRole: 'cliente',
    creditGrant: 3000,
    maxUses: 50,
    usedCount: 0,
    status: 'active',
    expiresAt: '2027-12-31T23:59:59.000Z',
  },
];

export const DEMO_ENGINES: VoiceEngine[] = [
  {
    id: 'eng_chatterbox_mit',
    code: 'chatterbox-mit-http',
    name: 'Chatterbox (Licença MIT)',
    category: 'Síntese e Clonagem Comercial',
    licenseModel: 'MIT Open Source — GPU Externa',
    licenseScope: 'ambas',
    adapterType: 'http_inference_chatterbox',
    capabilities: [
      'Clonagem de voz com consentimento',
      'Design paramétrico de voz',
      'Controle de emoção e cadência',
      'Histórias e Audiobook',
    ],
    creditCostPerUnit: 45,
    unitLabel: 'minuto de áudio',
    status: 'awaiting_integration',
    endpointConfigured: false,
    notes:
      'Adaptador HTTP pronto para serviço de GPU externo ao Cloudflare Worker. Configure CHATTERBOX_API_URL e CHATTERBOX_API_KEY via Wrangler.',
  },
  {
    id: 'eng_dublagem_pipeline',
    code: 'konig-dub-pipeline',
    name: 'Pipeline de Dublagem & Sincronia',
    category: 'Dublagem Multilíngue',
    licenseModel: 'Licença Interna de Estúdio',
    licenseScope: 'comercial',
    adapterType: 'http_inference_dubbing',
    capabilities: [
      'Separação de trilha e voz',
      'Mapeamento por locutor',
      'Sincronia labial opcional',
      'Geração de legendas SRT/VTT',
    ],
    creditCostPerUnit: 90,
    unitLabel: 'minuto de vídeo',
    status: 'awaiting_integration',
    endpointConfigured: false,
    notes:
      'Orquestra dublagem por segmento na Cloudflare Queue com renderização vocal delegada ao serviço externo.',
  },
  {
    id: 'eng_transcricao_diarizacao',
    code: 'konig-asr-diarize',
    name: 'Motor de Transcrição & Diarização',
    category: 'Reconhecimento de Fala',
    licenseModel: 'Licença Interna de Estúdio',
    licenseScope: 'ambas',
    adapterType: 'http_inference_asr',
    capabilities: [
      'Diarização multi-locutor',
      'Timestamps de alta precisão',
      'Nível de confiança por trecho',
      'Exportação SRT, VTT, TXT e DOCX',
    ],
    creditCostPerUnit: 15,
    unitLabel: 'minuto de áudio',
    status: 'awaiting_integration',
    endpointConfigured: false,
    notes:
      'Processa arquivos enviados ao Cloudflare R2 e retorna segmentos diarizados editáveis no estúdio.',
  },
  {
    id: 'eng_dsp_ferramentas',
    code: 'konig-dsp-chain',
    name: 'Cadeia DSP de Pré e Pós-Produção',
    category: 'Ferramentas de Áudio',
    licenseModel: 'Licença Interna de Estúdio',
    licenseScope: 'ambas',
    adapterType: 'http_inference_dsp',
    capabilities: [
      'Normalização -14 / -16 LUFS',
      'Remoção de ruído de fundo',
      'Corte automático de silêncios',
      'Ajuste de pitch, velocidade e formato',
    ],
    creditCostPerUnit: 10,
    unitLabel: 'arquivo processado',
    status: 'awaiting_integration',
    endpointConfigured: false,
    notes:
      'Pipeline determinístico de masterização e conversão WAV, MP3, FLAC e OGG conectado ao bucket R2.',
  },
];

export const DEMO_VOICES: VoiceProfile[] = [
  {
    id: 'voice_demo_clara',
    workspaceId: DEMO_WORKSPACE_ID,
    name: 'Clara Mendonça (Demo)',
    origin: 'galeria',
    language: 'pt-BR',
    accent: 'Sudeste Neutro',
    gender: 'feminina',
    ageGroup: 'adulta',
    useCase: 'Audiobook',
    licenseType: 'comercial',
    engineId: 'eng_chatterbox_mit',
    description: 'Dicção equilibrada, respiração natural e timbre claro para narrações longas e institucionais.',
    parameters: { age: 34, pitch: 0, pace: 1.0, emotion: 'caloroso', accent: 'Sudeste Neutro' },
    waveform: [0.18, 0.42, 0.68, 0.55, 0.82, 0.64, 0.39, 0.71, 0.88, 0.52, 0.33, 0.61, 0.77, 0.45, 0.29, 0.66, 0.74, 0.41, 0.24, 0.58, 0.69, 0.37, 0.22, 0.48],
    sampleDurationSec: 11.4,
    isFavorite: true,
    isDemo: true,
    createdAt: '2026-12-01T10:00:00.000Z',
  },
  {
    id: 'voice_demo_rafael',
    workspaceId: DEMO_WORKSPACE_ID,
    name: 'Rafael Couto (Demo)',
    origin: 'galeria',
    language: 'pt-BR',
    accent: 'Paulistano',
    gender: 'masculina',
    ageGroup: 'adulta',
    useCase: 'Comercial',
    licenseType: 'comercial',
    engineId: 'eng_chatterbox_mit',
    description: 'Presença de estúdio médio-grave, articulação direta para filmes de marca e vídeos técnicos.',
    parameters: { age: 39, pitch: -2, pace: 1.05, emotion: 'firme', accent: 'Paulistano' },
    waveform: [0.28, 0.64, 0.85, 0.72, 0.49, 0.91, 0.78, 0.52, 0.41, 0.84, 0.69, 0.44, 0.73, 0.88, 0.61, 0.35, 0.59, 0.77, 0.51, 0.39, 0.72, 0.63, 0.32, 0.25],
    sampleDurationSec: 9.8,
    isFavorite: true,
    isDemo: true,
    createdAt: '2026-12-02T11:15:00.000Z',
  },
  {
    id: 'voice_demo_luiza',
    workspaceId: DEMO_WORKSPACE_ID,
    name: 'Luiza Ferreira (Demo)',
    origin: 'design',
    language: 'pt-BR',
    accent: 'Nordeste Suave',
    gender: 'feminina',
    ageGroup: 'jovem',
    useCase: 'Histórias',
    licenseType: 'comercial',
    engineId: 'eng_chatterbox_mit',
    description: 'Expressividade ágil com variação prosódica alta para diálogos de ficção e podcasts narrativos.',
    parameters: { age: 25, pitch: 2, pace: 1.08, emotion: 'entusiasmado', accent: 'Nordeste Suave' },
    waveform: [0.22, 0.58, 0.41, 0.79, 0.92, 0.48, 0.67, 0.83, 0.36, 0.72, 0.59, 0.88, 0.44, 0.63, 0.75, 0.31, 0.68, 0.84, 0.52, 0.41, 0.76, 0.47, 0.34, 0.28],
    sampleDurationSec: 8.6,
    isFavorite: false,
    isDemo: true,
    createdAt: '2026-12-04T09:40:00.000Z',
  },
  {
    id: 'voice_demo_henrique',
    workspaceId: DEMO_WORKSPACE_ID,
    name: 'Henrique Bastos (Demo)',
    origin: 'clone',
    language: 'pt-BR',
    accent: 'Sul Neutro',
    gender: 'masculina',
    ageGroup: 'madura',
    useCase: 'Documentário',
    licenseType: 'pessoal',
    engineId: 'eng_chatterbox_mit',
    description: 'Perfil clonado de demonstração com consentimento registrado, ritmo pausado e gravidade controlada.',
    parameters: { age: 54, pitch: -4, pace: 0.92, emotion: 'neutro', accent: 'Sul Neutro' },
    waveform: [0.31, 0.49, 0.62, 0.58, 0.71, 0.66, 0.43, 0.55, 0.68, 0.59, 0.37, 0.52, 0.64, 0.73, 0.48, 0.39, 0.61, 0.57, 0.42, 0.51, 0.65, 0.44, 0.29, 0.21],
    sampleDurationSec: 12.1,
    isFavorite: false,
    consentId: 'cons_demo_1',
    isDemo: true,
    createdAt: '2026-12-06T16:00:00.000Z',
  },
  {
    id: 'voice_demo_sofia_en',
    workspaceId: DEMO_WORKSPACE_ID,
    name: 'Sofia Morales (Demo)',
    origin: 'galeria',
    language: 'es-LA',
    accent: 'Latam Neutro',
    gender: 'feminina',
    ageGroup: 'adulta',
    useCase: 'Dublagem',
    licenseType: 'comercial',
    engineId: 'eng_dublagem_pipeline',
    description: 'Voz preparada para localização América Latina com sincronia estável de sílabas em dublagem.',
    parameters: { age: 31, pitch: 1, pace: 1.02, emotion: 'neutro', accent: 'Latam Neutro' },
    waveform: [0.24, 0.51, 0.73, 0.62, 0.44, 0.79, 0.68, 0.38, 0.62, 0.81, 0.57, 0.46, 0.72, 0.53, 0.34, 0.66, 0.78, 0.49, 0.39, 0.63, 0.54, 0.38, 0.27, 0.22],
    sampleDurationSec: 9.2,
    isFavorite: false,
    isDemo: true,
    createdAt: '2026-12-08T13:20:00.000Z',
  },
  {
    id: 'voice_demo_alex_en',
    workspaceId: DEMO_WORKSPACE_ID,
    name: 'Alex Mercer (Demo)',
    origin: 'galeria',
    language: 'en-US',
    accent: 'General American',
    gender: 'neutra',
    ageGroup: 'adulta',
    useCase: 'Treinamento',
    licenseType: 'comercial',
    engineId: 'eng_chatterbox_mit',
    description: 'Timbre equilibrado em inglês americano para cursos corporativos, demos de software e localização.',
    parameters: { age: 33, pitch: 0, pace: 1.0, emotion: 'firme', accent: 'General American' },
    waveform: [0.21, 0.46, 0.65, 0.74, 0.53, 0.62, 0.79, 0.58, 0.41, 0.69, 0.77, 0.51, 0.44, 0.67, 0.71, 0.48, 0.37, 0.63, 0.69, 0.43, 0.55, 0.49, 0.31, 0.19],
    sampleDurationSec: 10.5,
    isFavorite: false,
    isDemo: true,
    createdAt: '2026-12-10T08:45:00.000Z',
  },
];

export const DEMO_CONSENTS: VoiceConsentRecord[] = [
  {
    id: 'cons_demo_1',
    workspaceId: DEMO_WORKSPACE_ID,
    userId: 'usr_demo_operador',
    voiceOwnerName: 'Henrique Bastos (Exemplo Demo)',
    authorizationType: 'terceiro_autorizado',
    documentReference: 'TERMO-DEMO-2026-001',
    consentTextVersion: 'KONIG-VOZ-RESP-v1',
    accepted: true,
    sampleAssetId: null,
    createdAt: '2026-12-06T15:55:00.000Z',
  },
];

export const DEMO_PROJECTS: StudioProject[] = [
  {
    id: 'proj_demo_dub',
    workspaceId: DEMO_WORKSPACE_ID,
    module: 'dubbing',
    title: 'Filme Institucional 2026 — Dublagem PT-BR → ES-LA',
    description: 'Localização de vídeo institucional com 3 segmentos diarizados e legenda VTT.',
    status: 'aguardando_integracao',
    priority: 'alta',
    payload: { sourceLang: 'pt-BR', targetLang: 'es-LA', lipSync: true },
    isDemo: true,
    createdAt: '2026-12-14T11:00:00.000Z',
    updatedAt: '2026-12-15T18:10:00.000Z',
  },
  {
    id: 'proj_demo_abk',
    workspaceId: DEMO_WORKSPACE_ID,
    module: 'audiobook',
    title: 'Manual de Arquitetura Sonora — Audiobook',
    description: '4 capítulos configurados com dicionário de pronúncia técnica.',
    status: 'em_producao',
    priority: 'normal',
    payload: { narratorVoiceId: 'voice_demo_clara', exportFormat: 'WAV 48kHz' },
    isDemo: true,
    createdAt: '2026-12-11T09:00:00.000Z',
    updatedAt: '2026-12-15T14:20:00.000Z',
  },
  {
    id: 'proj_demo_story',
    workspaceId: DEMO_WORKSPACE_ID,
    module: 'stories',
    title: 'Episódio Piloto — Roteiro Multi-Personagem',
    description: 'Cena de abertura com 2 personagens e marcações emocionais por fala.',
    status: 'rascunho',
    priority: 'normal',
    payload: { scenes: 2, lines: 4 },
    isDemo: true,
    createdAt: '2026-12-13T16:30:00.000Z',
    updatedAt: '2026-12-15T10:15:00.000Z',
  },
  {
    id: 'proj_demo_trans',
    workspaceId: DEMO_WORKSPACE_ID,
    module: 'transcription',
    title: 'Entrevista Técnica — Acústica de Estúdio',
    description: 'Transcrição com 2 locutores, timestamps e índice de confiança revisado.',
    status: 'concluido',
    priority: 'baixa',
    payload: { language: 'pt-BR', speakers: 2 },
    isDemo: true,
    createdAt: '2026-12-10T10:00:00.000Z',
    updatedAt: '2026-12-12T15:00:00.000Z',
  },
];

export const DEMO_JOBS: StudioJob[] = [
  {
    id: 'job_demo_1',
    workspaceId: DEMO_WORKSPACE_ID,
    projectId: 'proj_demo_abk',
    module: 'audiobook',
    title: 'Audiobook · Capítulo 01 — Fundamentos do Som',
    engineId: 'eng_chatterbox_mit',
    status: 'done',
    priority: 'normal',
    progress: 100,
    creditsReserved: 0,
    payload: { chapter: 1, format: 'WAV 48kHz' },
    statusMessage: 'Registro de demonstração concluído.',
    isDemo: true,
    createdAt: '2026-12-12T14:00:00.000Z',
    updatedAt: '2026-12-12T14:20:00.000Z',
  },
  {
    id: 'job_demo_2',
    workspaceId: DEMO_WORKSPACE_ID,
    projectId: 'proj_demo_dub',
    module: 'dubbing',
    title: 'Dublagem · Filme Institucional (ES-LA + Sincronia Labial)',
    engineId: 'eng_dublagem_pipeline',
    status: 'awaiting_integration',
    priority: 'alta',
    progress: 0,
    creditsReserved: 180,
    payload: { sourceLang: 'pt-BR', targetLang: 'es-LA', lipSync: true },
    statusMessage: 'Aguardando integração: serviço GPU externo ainda não configurado no Worker.',
    isDemo: true,
    createdAt: '2026-12-15T18:10:00.000Z',
    updatedAt: '2026-12-15T18:10:00.000Z',
  },
  {
    id: 'job_demo_3',
    workspaceId: DEMO_WORKSPACE_ID,
    projectId: 'proj_demo_abk',
    module: 'audiobook',
    title: 'Audiobook · Capítulo 02 — Sala de Controle',
    engineId: 'eng_chatterbox_mit',
    status: 'queued',
    priority: 'normal',
    progress: 25,
    creditsReserved: 135,
    payload: { chapter: 2, format: 'MP3 320kbps' },
    statusMessage: 'Na fila Cloudflare Queues aguardando despacho ao adaptador Chatterbox (MIT).',
    isDemo: true,
    createdAt: '2026-12-16T09:15:00.000Z',
    updatedAt: '2026-12-16T09:15:00.000Z',
  },
  {
    id: 'job_demo_4',
    workspaceId: DEMO_WORKSPACE_ID,
    projectId: null,
    module: 'audio-tools',
    title: 'Ferramentas DSP · Normalização -14 LUFS + Remoção de Ruído',
    engineId: 'eng_dsp_ferramentas',
    status: 'failed',
    priority: 'baixa',
    progress: 40,
    creditsReserved: 0,
    payload: { loudnessTarget: -14, denoise: true },
    statusMessage: 'Exemplo de estado de erro: endpoint DSP externo indisponível (pode ser repetido).',
    isDemo: true,
    createdAt: '2026-12-15T12:00:00.000Z',
    updatedAt: '2026-12-15T12:04:00.000Z',
  },
];

export const DEMO_LEDGER: CreditLedgerEntry[] = [
  {
    id: 'led_demo_1',
    workspaceId: DEMO_WORKSPACE_ID,
    jobId: null,
    entryType: 'grant',
    amount: 25000,
    balanceAfter: 25000,
    reason: 'Dotação inicial de demonstração do workspace',
    createdAt: '2026-12-01T10:00:00.000Z',
  },
  {
    id: 'led_demo_2',
    workspaceId: DEMO_WORKSPACE_ID,
    jobId: 'job_demo_1',
    entryType: 'debit',
    amount: -320,
    balanceAfter: 24680,
    reason: 'Demo — Renderização de prévia de capítulo (Audiobook)',
    createdAt: '2026-12-12T14:20:00.000Z',
  },
  {
    id: 'led_demo_3',
    workspaceId: DEMO_WORKSPACE_ID,
    jobId: 'job_demo_2',
    entryType: 'reserve',
    amount: -180,
    balanceAfter: 24500,
    reason: 'Demo — Reserva para dublagem aguardando integração GPU',
    createdAt: '2026-12-15T18:10:00.000Z',
  },
  {
    id: 'led_demo_4',
    workspaceId: DEMO_WORKSPACE_ID,
    jobId: 'job_demo_3',
    entryType: 'reserve',
    amount: -135,
    balanceAfter: 24365,
    reason: 'Demo — Reserva para Capítulo 02 (Chatterbox MIT)',
    createdAt: '2026-12-16T09:15:00.000Z',
  },
];

export const DEMO_TRANSCRIPTIONS: TranscriptionRecord[] = [
  {
    id: 'trans_demo_1',
    workspaceId: DEMO_WORKSPACE_ID,
    title: 'Entrevista Técnica — Acústica de Estúdio (Demo)',
    language: 'pt-BR',
    durationSeconds: 74.2,
    status: 'ready',
    isDemo: true,
    createdAt: '2026-12-10T10:00:00.000Z',
    updatedAt: '2026-12-12T15:00:00.000Z',
    segments: [
      {
        id: 'tseg_1',
        speaker: 'Locutor A (Direção)',
        startSec: 0.4,
        endSec: 9.8,
        confidence: 0.98,
        text: 'Antes de gravar uma amostra para clonagem vocal, a primeira verificação é o ruído de fundo da sala.',
      },
      {
        id: 'tseg_2',
        speaker: 'Locutor B (Engenharia)',
        startSec: 10.2,
        endSec: 21.5,
        confidence: 0.95,
        text: 'Exato. Manter distância constante do microfone e evitar reverberação melhora muito a fidelidade do timbre.',
      },
      {
        id: 'tseg_3',
        speaker: 'Locutor A (Direção)',
        startSec: 22.1,
        endSec: 34.0,
        confidence: 0.92,
        text: 'E toda voz de terceiros precisa de consentimento registrado no estúdio antes de entrar na fila de treino.',
      },
      {
        id: 'tseg_4',
        speaker: 'Locutor B (Engenharia)',
        startSec: 34.8,
        endSec: 46.6,
        confidence: 0.87,
        text: 'Depois de validado, o arquivo vai para o bucket R2 e o job é encaminhado ao adaptador Chatterbox em GPU.',
      },
    ],
  },
];

export const DEMO_DUBBING_SEGMENTS: DubbingSegment[] = [
  {
    id: 'dub_1',
    speaker: 'Apresentadora',
    startSec: 0.0,
    endSec: 7.4,
    sourceText: 'Bem-vindos ao estúdio de produção vocal da Bravo Labs.',
    translatedText: 'Bienvenidos al estudio de producción vocal de Bravo Labs.',
    voiceId: 'voice_demo_sofia_en',
  },
  {
    id: 'dub_2',
    speaker: 'Engenheiro de Áudio',
    startSec: 8.0,
    endSec: 16.5,
    sourceText: 'Cada projeto passa por controle de loudness, consentimento e rastreamento na fila.',
    translatedText: 'Cada proyecto pasa por control de sonoridad, consentimiento y seguimiento en cola.',
    voiceId: 'voice_demo_alex_en',
  },
  {
    id: 'dub_3',
    speaker: 'Apresentadora',
    startSec: 17.2,
    endSec: 25.0,
    sourceText: 'Agora vamos exportar as faixas sincronizadas junto com as legendas.',
    translatedText: 'Ahora vamos a exportar las pistas sincronizadas junto con los subtítulos.',
    voiceId: 'voice_demo_sofia_en',
  },
];

export const DEMO_STORY_LINES: StoryLine[] = [
  {
    id: 'st_1',
    scene: 'Cena 01 — Cabine de Gravação',
    character: 'Narradora',
    voiceId: 'voice_demo_clara',
    emotion: 'caloroso',
    text: 'A luz verde da cabine se acendeu em silêncio absoluto. Tudo estava pronto para a primeira tomada.',
    pauseMs: 450,
  },
  {
    id: 'st_2',
    scene: 'Cena 01 — Cabine de Gravação',
    character: 'Diretor',
    voiceId: 'voice_demo_rafael',
    emotion: 'firme',
    text: 'Vamos manter o ritmo pausado na segunda frase e sustentar a intenção no encerramento.',
    pauseMs: 300,
  },
  {
    id: 'st_3',
    scene: 'Cena 02 — Sala de Mixagem',
    character: 'Produtora',
    voiceId: 'voice_demo_luiza',
    emotion: 'entusiasmado',
    text: 'A leitura encaixou exatamente no tempo do corte. Podemos enviar para revisão final.',
    pauseMs: 500,
  },
];

export const DEMO_AUDIOBOOK_CHAPTERS: AudiobookChapter[] = [
  {
    id: 'chap_1',
    number: 1,
    title: 'Capítulo 01 — Fundamentos do Som em Estúdio',
    wordCount: 1420,
    estimatedMinutes: 9.5,
    status: 'done',
    progress: 100,
    textExcerpt: 'A captura limpa começa muito antes dos conversores digitais: nasce no posicionamento e na escuta ativa.',
  },
  {
    id: 'chap_2',
    number: 2,
    title: 'Capítulo 02 — Sala de Controle e Dinâmica',
    wordCount: 1860,
    estimatedMinutes: 12.4,
    status: 'queued',
    progress: 25,
    textExcerpt: 'Controlar a faixa dinâmica sem esmagar a naturalidade da fala é o que separa um áudio cansativo de uma leitura envolvente.',
  },
  {
    id: 'chap_3',
    number: 3,
    title: 'Capítulo 03 — Dicção, Pausas e Respiração',
    wordCount: 1610,
    estimatedMinutes: 10.7,
    status: 'awaiting_integration',
    progress: 0,
    textExcerpt: 'Cada vírgula no texto impresso corresponde a uma intenção acústica distinta quando ganha voz.',
  },
];

export const DEMO_PRONUNCIATION_DICTIONARY: PronunciationEntry[] = [
  { id: 'pron_1', term: 'KONIG', phonetic: 'KÔ-nig', notes: 'Marca do estúdio — tônica na primeira sílaba' },
  { id: 'pron_2', term: 'LUFS', phonetic: 'lúfs', notes: 'Unidade de loudness integrado' },
  { id: 'pron_3', term: 'Chatterbox', phonetic: 'TCHÉ-ter-bóks', notes: 'Nome técnico do motor MIT' },
];
