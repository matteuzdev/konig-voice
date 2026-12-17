import React, { useRef, useState } from 'react';
import { Check, CheckCircle2, Mic, ShieldCheck, Square, Upload } from 'lucide-react';
import { calculateCloneReadiness } from '../../../shared/studioLogic';
import type { SignedUploadTicket } from '../../../shared/types';
import { apiClient } from '../../services/apiClient';
import { WaveformPlayer } from '../../components/common/WaveformPlayer';

interface VoiceCloneModuleProps {
  onNotify: (title: string, description?: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
  onDataChanged: () => void;
}

export const VoiceCloneModule: React.FC<VoiceCloneModuleProps> = ({
  onNotify,
  onDataChanged,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [voiceName, setVoiceName] = useState('');
  const [language, setLanguage] = useState('pt-BR');
  const [accent, setAccent] = useState('Sudeste Neutro');
  const [licenseType, setLicenseType] = useState<'pessoal' | 'comercial'>('comercial');

  const [isRecording, setIsRecording] = useState(false);
  const [recordedSeconds, setRecordedSeconds] = useState(0);
  const [uploadedTicket, setUploadedTicket] = useState<SignedUploadTicket | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [uploading, setUploading] = useState(false);

  const [cleanEnvironment, setCleanEnvironment] = useState(true);
  const [consistentVolume, setConsistentVolume] = useState(true);
  const [minimumDurationMet, setMinimumDurationMet] = useState(false);

  const [ownerName, setOwnerName] = useState('');
  const [authType, setAuthType] = useState<'propria' | 'terceiro_autorizado'>('propria');
  const [docRef, setDocRef] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(false);

  const [trainingStatus, setTrainingStatus] = useState<string>('Não iniciado');
  const [submitting, setSubmitting] = useState(false);
  const [testPhrase, setTestPhrase] = useState(
    'Olá, esta é uma leitura de validação no estúdio KONIG Voice da Bravo Labs.'
  );

  const readiness = calculateCloneReadiness({
    hasAudioSample: Boolean(uploadedTicket) || recordedSeconds >= 30,
    cleanEnvironment,
    consistentVolume,
    minimumDurationMet: minimumDurationMet || recordedSeconds >= 30,
    consentAccepted: consentAccepted && ownerName.trim().length >= 2,
    voiceNameValid: voiceName.trim().length >= 2,
  });

  const handleToggleRecord = () => {
    if (isRecording) {
      setIsRecording(false);
      setRecordedSeconds(36);
      setMinimumDurationMet(true);
      setUploadedFileName('captura_microfone_estudiovoz.wav (simulação local)');
      onNotify(
        'Amostra capturada localmente',
        'Para envio definitivo ao Cloudflare R2, anexe um arquivo WAV/MP3 ou aguarde a captura WebAudio final.',
        'info'
      );
    } else {
      setIsRecording(true);
      setRecordedSeconds(0);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const ticket = await apiClient.uploadAudioToR2(file, 'voice-clone');
      setUploadedTicket(ticket);
      setUploadedFileName(file.name);
      setMinimumDurationMet(true);
      onNotify(
        'Amostra enviada via URL assinada R2',
        `Chave registrada: ${ticket.r2Key}`,
        'success'
      );
    } catch (err) {
      onNotify(
        'Erro no upload da amostra',
        err instanceof Error ? err.message : 'Verifique o formato e tamanho do arquivo.',
        'error'
      );
    } finally {
      setUploading(false);
    }
  };

  const handleStartTraining = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!readiness.ready) {
      onNotify(
        'Checklist incompleto',
        `Faltam ${readiness.missing.length} requisitos obrigatórios antes do envio.`,
        'warning'
      );
      return;
    }

    setSubmitting(true);
    try {
      const consentRes = await apiClient.createConsent({
        voiceOwnerName: ownerName.trim(),
        authorizationType: authType,
        documentReference: docRef.trim() || 'AUTO-DECLARACAO-ESTUDIO',
        accepted: true,
        sampleAssetId: uploadedTicket?.assetId || null,
      });

      await apiClient.createVoice({
        name: voiceName.trim(),
        origin: 'clone',
        language,
        accent,
        gender: 'neutra',
        ageGroup: 'adulta',
        useCase: 'Clonagem Autorizada',
        licenseType,
        description: `Clone autorizado de ${ownerName.trim()} (${language}).`,
        parameters: { age: 34, pitch: 0, pace: 1.0, emotion: 'neutro', accent },
        consentId: consentRes.consent.id,
        r2SampleKey: uploadedTicket?.r2Key || null,
      });

      const jobRes = await apiClient.createJob({
        module: 'voice-clone',
        title: `Clone de voz · ${voiceName.trim()} (${language})`,
        engineId: 'eng_chatterbox_mit',
        estimatedCredits: 120,
        payload: {
          consentId: consentRes.consent.id,
          r2SampleKey: uploadedTicket?.r2Key || null,
          language,
        },
      });

      setTrainingStatus(
        jobRes.job.status === 'awaiting_integration'
          ? 'Aguardando integração GPU (Chatterbox MIT)'
          : 'Em processamento na fila'
      );
      onDataChanged();
      onNotify(
        'Perfil e consentimento registrados',
        jobRes.job.statusMessage,
        jobRes.job.status === 'awaiting_integration' ? 'warning' : 'success'
      );
    } catch (err) {
      onNotify(
        'Falha ao iniciar clonagem',
        err instanceof Error ? err.message : 'Erro ao comunicar com a API.',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-medium text-[#8C99AD]">Clonagem Supervisionada · Chatterbox (MIT)</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#EDF1F7] mt-1">Clone de voz</h1>
        <p className="text-sm text-[#8C99AD] mt-1.5 max-w-2xl">
          Envie ou grave uma amostra limpa para o Cloudflare R2, registre a autorização obrigatória do titular e encaminhe o perfil para treinamento no adaptador Chatterbox.
        </p>
      </div>

      <form onSubmit={handleStartTraining} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 7 cols: Capture + Consent + Identity */}
        <div className="lg:col-span-7 space-y-6">
          {/* Audio Capture / R2 Upload */}
          <section className="rounded-lg border border-[#202937] bg-[#10141A] p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-[#EDF1F7]">1. Amostra de áudio</h2>
              <span className="font-mono text-xs text-[#8C99AD]">WAV · MP3 · FLAC · até 150 MB</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleToggleRecord}
                className={`h-11 px-4 rounded-md border text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  isRecording
                    ? 'border-[#E55353] bg-[#241215] text-[#EDF1F7]'
                    : 'border-[#253142] bg-[#141A23] text-[#EDF1F7] hover:border-[#16E2A8]'
                }`}
              >
                {isRecording ? (
                  <>
                    <Square className="w-4 h-4 text-[#E55353]" />
                    Parar gravação
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4 text-[#16E2A8]" />
                    Gravar no navegador
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="h-11 px-4 rounded-md border border-[#253142] bg-[#141A23] text-sm font-medium text-[#EDF1F7] hover:border-[#16E2A8] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Upload className="w-4 h-4 text-[#16E2A8]" />
                {uploading ? 'Enviando para R2...' : 'Enviar arquivo (R2)'}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*"
                onChange={handleFileChange}
                className="sr-only"
                aria-label="Selecionar arquivo de áudio para clone de voz"
              />
            </div>

            {uploadedFileName && (
              <div className="rounded-md border border-[#202937] bg-[#0C0F14] px-3.5 py-2.5 text-xs flex items-center justify-between gap-3">
                <span className="text-[#EDF1F7] truncate">{uploadedFileName}</span>
                <span className="font-mono text-[#16E2A8] shrink-0">
                  {uploadedTicket ? 'Assinado R2' : 'Amostra pronta'}
                </span>
              </div>
            )}

            {/* Quality Checklist */}
            <div className="pt-3 border-t border-[#202937] space-y-2.5">
              <p className="text-xs font-medium text-[#8C99AD]">
                Checklist de qualidade da gravação ({readiness.completedCount}/{readiness.totalCount})
              </p>
              <label className="flex items-center gap-3 text-sm text-[#D1D8E3] cursor-pointer">
                <input
                  type="checkbox"
                  checked={cleanEnvironment}
                  onChange={(e) => setCleanEnvironment(e.target.checked)}
                  className="h-4 w-4 accent-[#16E2A8]"
                />
                Ambiente silencioso, sem música de fundo ou eco acentuado
              </label>
              <label className="flex items-center gap-3 text-sm text-[#D1D8E3] cursor-pointer">
                <input
                  type="checkbox"
                  checked={consistentVolume}
                  onChange={(e) => setConsistentVolume(e.target.checked)}
                  className="h-4 w-4 accent-[#16E2A8]"
                />
                Microfone estável sem clipping ou cortes bruscos
              </label>
              <label className="flex items-center gap-3 text-sm text-[#D1D8E3] cursor-pointer">
                <input
                  type="checkbox"
                  checked={minimumDurationMet}
                  onChange={(e) => setMinimumDurationMet(e.target.checked)}
                  className="h-4 w-4 accent-[#16E2A8]"
                />
                Amostra com pelo menos 30 segundos de fala contínua
              </label>
            </div>
          </section>

          {/* Voice Profile Identity */}
          <section className="rounded-lg border border-[#202937] bg-[#10141A] p-5 space-y-4">
            <h2 className="text-base font-semibold text-[#EDF1F7]">2. Identificação do perfil</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="clone-name" className="block text-xs font-medium text-[#B8C2D1]">
                  Nome da voz
                </label>
                <input
                  id="clone-name"
                  type="text"
                  value={voiceName}
                  onChange={(e) => setVoiceName(e.target.value)}
                  placeholder="Ex.: Locução Oficial Marca"
                  className="w-full h-10 px-3 rounded-md border border-[#253142] bg-[#0C0F14] text-sm text-[#EDF1F7] placeholder:text-[#6E7C91]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="clone-lang" className="block text-xs font-medium text-[#B8C2D1]">
                  Idioma principal
                </label>
                <select
                  id="clone-lang"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full h-10 px-3 rounded-md border border-[#253142] bg-[#0C0F14] text-sm text-[#EDF1F7]"
                >
                  <option value="pt-BR">Português (Brasil)</option>
                  <option value="en-US">Inglês (EUA)</option>
                  <option value="es-LA">Espanhol (Latam)</option>
                  <option value="pt-PT">Português (Portugal)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="clone-accent" className="block text-xs font-medium text-[#B8C2D1]">
                  Sotaque / variação regional
                </label>
                <input
                  id="clone-accent"
                  type="text"
                  value={accent}
                  onChange={(e) => setAccent(e.target.value)}
                  className="w-full h-10 px-3 rounded-md border border-[#253142] bg-[#0C0F14] text-sm text-[#EDF1F7]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="clone-license" className="block text-xs font-medium text-[#B8C2D1]">
                  Escopo de licença
                </label>
                <select
                  id="clone-license"
                  value={licenseType}
                  onChange={(e) => setLicenseType(e.target.value as 'pessoal' | 'comercial')}
                  className="w-full h-10 px-3 rounded-md border border-[#253142] bg-[#0C0F14] text-sm text-[#EDF1F7]"
                >
                  <option value="comercial">Comercial (workspace licenciado)</option>
                  <option value="pessoal">Pessoal / interno</option>
                </select>
              </div>
            </div>
          </section>

          {/* Mandatory Consent */}
          <section className="rounded-lg border border-[#202937] bg-[#10141A] p-5 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#16E2A8]" />
              <h2 className="text-base font-semibold text-[#EDF1F7]">
                3. Consentimento e autorização da voz
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="consent-owner" className="block text-xs font-medium text-[#B8C2D1]">
                  Titular da voz
                </label>
                <input
                  id="consent-owner"
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="Nome completo do titular"
                  className="w-full h-10 px-3 rounded-md border border-[#253142] bg-[#0C0F14] text-sm text-[#EDF1F7] placeholder:text-[#6E7C91]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="consent-type" className="block text-xs font-medium text-[#B8C2D1]">
                  Tipo de autorização
                </label>
                <select
                  id="consent-type"
                  value={authType}
                  onChange={(e) =>
                    setAuthType(e.target.value as 'propria' | 'terceiro_autorizado')
                  }
                  className="w-full h-10 px-3 rounded-md border border-[#253142] bg-[#0C0F14] text-sm text-[#EDF1F7]"
                >
                  <option value="propria">Voz própria do operador</option>
                  <option value="terceiro_autorizado">Terceiro com autorização formal</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="consent-doc" className="block text-xs font-medium text-[#B8C2D1]">
                Referência de contrato ou termo (opcional para voz própria)
              </label>
              <input
                id="consent-doc"
                type="text"
                value={docRef}
                onChange={(e) => setDocRef(e.target.value)}
                placeholder="Ex.: TERMO-2026-042"
                className="w-full h-10 px-3 rounded-md border border-[#253142] bg-[#0C0F14] text-sm text-[#EDF1F7] placeholder:text-[#6E7C91]"
              />
            </div>

            <label className="flex items-start gap-3 text-sm text-[#D1D8E3] cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={consentAccepted}
                onChange={(e) => setConsentAccepted(e.target.checked)}
                className="h-4 w-4 mt-0.5 accent-[#16E2A8]"
              />
              <span>
                Declaro possuir autorização expressa do titular para clonar e utilizar esta voz dentro das políticas de uso responsável do KONIG Voice — Bravo Labs.
              </span>
            </label>
          </section>
        </div>

        {/* Right 5 cols: Training Status + Test Player */}
        <div className="lg:col-span-5 space-y-6">
          <section className="rounded-lg border border-[#202937] bg-[#10141A] p-5 space-y-4">
            <h2 className="text-base font-semibold text-[#EDF1F7]">Status do treinamento</h2>
            <div className="flex items-center justify-between text-sm py-2 border-b border-[#202937]">
              <span className="text-[#8C99AD]">Estado atual</span>
              <span className="font-medium text-[#E5A93C]">{trainingStatus}</span>
            </div>
            <div className="flex items-center justify-between text-sm py-2 border-b border-[#202937]">
              <span className="text-[#8C99AD]">Motor de destino</span>
              <span className="font-mono text-xs text-[#EDF1F7]">Chatterbox (MIT)</span>
            </div>
            <div className="flex items-center justify-between text-sm py-2 border-b border-[#202937]">
              <span className="text-[#8C99AD]">Reserva estimada</span>
              <span className="font-mono text-xs tabular-nums text-[#EDF1F7]">120 créditos</span>
            </div>

            {!readiness.ready && (
              <div className="space-y-1.5 text-xs text-[#8C99AD]">
                <p className="font-medium text-[#B8C2D1]">Pendências para liberar o envio:</p>
                <ul className="space-y-1">
                  {readiness.missing.map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <span className="text-[#E5A93C]" aria-hidden="true">·</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {readiness.ready && (
              <p className="text-xs text-[#16E2A8] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Todos os requisitos de qualidade e consentimento foram cumpridos.
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-md bg-[#16E2A8] text-[#07130F] font-semibold text-sm hover:bg-[#2FF0B8] transition-colors disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
            >
              <Check className="w-4 h-4" />
              {submitting ? 'Registrando na fila...' : 'Registrar consentimento e enfileirar clone'}
            </button>
          </section>

          <section className="rounded-lg border border-[#202937] bg-[#10141A] p-5 space-y-4">
            <h2 className="text-base font-semibold text-[#EDF1F7]">Campo de teste da voz</h2>
            <div className="space-y-1.5">
              <label htmlFor="clone-test-phrase" className="block text-xs font-medium text-[#B8C2D1]">
                Texto para prévia após integração GPU
              </label>
              <textarea
                id="clone-test-phrase"
                rows={3}
                value={testPhrase}
                onChange={(e) => setTestPhrase(e.target.value)}
                className="w-full p-3 rounded-md border border-[#253142] bg-[#0C0F14] text-sm text-[#EDF1F7]"
              />
            </div>

            <WaveformPlayer
              peaks={[0.2, 0.55, 0.78, 0.62, 0.41, 0.85, 0.72, 0.44, 0.68, 0.81, 0.52, 0.35, 0.74, 0.63, 0.48, 0.79, 0.54, 0.31, 0.61, 0.45]}
              durationSec={8.5}
              label={voiceName.trim() || 'Prévia visual do perfil de clone'}
              subtitle="Reprodução de waveform · síntese real via serviço GPU Chatterbox (MIT)"
              onPlayNotice={() =>
                onNotify(
                  'Prévia visual de waveform',
                  'A síntese vocal real será executada quando CHATTERBOX_API_URL estiver configurado no Worker.',
                  'info'
                )
              }
            />
          </section>
        </div>
      </form>
    </div>
  );
};
