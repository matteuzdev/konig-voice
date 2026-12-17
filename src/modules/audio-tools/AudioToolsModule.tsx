import React, { useRef, useState } from 'react';
import { Sliders, Upload } from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import { WaveformPlayer } from '../../components/common/WaveformPlayer';

interface AudioToolsModuleProps {
  onNotify: (title: string, description?: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
  onDataChanged: () => void;
}

export const AudioToolsModule: React.FC<AudioToolsModuleProps> = ({
  onNotify,
  onDataChanged,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState('locucao_bruta_estudiovoz.wav (demo)');
  const [r2Key, setR2Key] = useState<string | null>(null);
  const [outputFormat, setOutputFormat] = useState<'wav' | 'mp3' | 'flac' | 'ogg'>('wav');
  const [sampleRate, setSampleRate] = useState('48000');
  const [loudnessTarget, setLoudnessTarget] = useState(-14);
  const [noiseReductionDb, setNoiseReductionDb] = useState(12);
  const [trimSilence, setTrimSilence] = useState(true);
  const [silenceThresholdDb, setSilenceThresholdDb] = useState(-42);
  const [pitchSemitones, setPitchSemitones] = useState(0);
  const [speedMultiplier, setSpeedMultiplier] = useState(1.0);
  const [submitting, setSubmitting] = useState(false);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const ticket = await apiClient.uploadAudioToR2(file, 'audio-tools');
      setFileName(file.name);
      setR2Key(ticket.r2Key);
      onNotify('Arquivo enviado ao R2', `Pronto para cadeia DSP (${ticket.r2Key}).`, 'success');
    } catch (err) {
      onNotify('Falha no upload', err instanceof Error ? err.message : 'Formato não suportado.', 'error');
    }
  };

  const handleProcessChain = async () => {
    setSubmitting(true);
    try {
      const res = await apiClient.createJob({
        module: 'audio-tools',
        title: `Ferramentas DSP · ${fileName} (${outputFormat.toUpperCase()} · ${loudnessTarget} LUFS)`,
        engineId: 'eng_dsp_ferramentas',
        estimatedCredits: 10,
        payload: {
          r2Key,
          outputFormat,
          sampleRate: Number(sampleRate),
          loudnessTarget,
          noiseReductionDb,
          trimSilence,
          silenceThresholdDb,
          pitchSemitones,
          speedMultiplier,
        },
      });
      onDataChanged();
      onNotify(
        'Cadeia DSP enviada à fila',
        res.job.statusMessage,
        res.job.status === 'awaiting_integration' ? 'warning' : 'success'
      );
    } catch (err) {
      onNotify('Erro ao enviar job DSP', err instanceof Error ? err.message : 'Falha na API.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#8C99AD]">Pré e Pós-Produção · Cadeia DSP & Waveform</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#EDF1F7] mt-1">Ferramentas de áudio</h1>
          <p className="text-sm text-[#8C99AD] mt-1.5 max-w-2xl">
            Converta formatos, normalize loudness integrado, reduza ruído de fundo, recorte silêncios e calibre pitch e velocidade em uma única cadeia.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="h-10 px-4 rounded-md border border-[#253142] bg-[#10141A] text-sm font-medium text-[#EDF1F7] hover:border-[#16E2A8] transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-4 h-4 text-[#16E2A8]" />
            Carregar áudio (R2)
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="audio/*"
            onChange={handleUpload}
            className="sr-only"
            aria-label="Carregar arquivo de áudio nas ferramentas DSP"
          />

          <button
            type="button"
            disabled={submitting}
            onClick={handleProcessChain}
            className="h-10 px-4 rounded-md bg-[#16E2A8] text-[#07130F] text-sm font-semibold hover:bg-[#2FF0B8] transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <Sliders className="w-4 h-4" />
            {submitting ? 'Enfileirando...' : 'Aplicar cadeia DSP (10 créditos)'}
          </button>
        </div>
      </div>

      {/* Waveform Editor Preview */}
      <WaveformPlayer
        peaks={[0.16, 0.24, 0.72, 0.88, 0.65, 0.54, 0.12, 0.08, 0.1, 0.69, 0.92, 0.77, 0.61, 0.45, 0.14, 0.11, 0.75, 0.83, 0.58, 0.42, 0.79, 0.68, 0.31, 0.18, 0.64, 0.71, 0.49, 0.22]}
        durationSec={18.4}
        label={`Editor de waveform · ${fileName}`}
        subtitle={`Saída ${outputFormat.toUpperCase()} ${Number(sampleRate) / 1000}kHz · Alvo ${loudnessTarget} LUFS · Velocidade ${speedMultiplier.toFixed(2)}x`}
        onPlayNotice={() =>
          onNotify(
            'Prévia visual do editor',
            'O processamento DSP definitivo será entregue pelo worker conectado ao Cloudflare R2.',
            'info'
          )
        }
      />

      {/* Tool Controls Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {/* Format Converter */}
        <section className="rounded-lg border border-[#202937] bg-[#10141A] p-5 space-y-4">
          <h2 className="text-base font-semibold text-[#EDF1F7]">1. Conversor de formatos</h2>
          <div className="grid grid-cols-2 gap-2">
            {(['wav', 'mp3', 'flac', 'ogg'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                aria-pressed={outputFormat === fmt}
                onClick={() => setOutputFormat(fmt)}
                className={`h-10 rounded-md border font-mono text-xs font-medium cursor-pointer transition-colors ${
                  outputFormat === fmt
                    ? 'border-[#16E2A8] bg-[#13221D] text-[#16E2A8]'
                    : 'border-[#253142] bg-[#0C0F14] text-[#B8C2D1] hover:text-[#EDF1F7]'
                }`}
              >
                {fmt.toUpperCase()}
              </button>
            ))}
          </div>
          <div className="space-y-1.5">
            <label htmlFor="dsp-sr" className="block text-xs font-medium text-[#B8C2D1]">
              Taxa de amostragem
            </label>
            <select
              id="dsp-sr"
              value={sampleRate}
              onChange={(e) => setSampleRate(e.target.value)}
              className="w-full h-10 px-3 rounded-md border border-[#253142] bg-[#0C0F14] font-mono text-xs text-[#EDF1F7]"
            >
              <option value="44100">44.1 kHz (Padrão streaming)</option>
              <option value="48000">48.0 kHz (Vídeo e broadcast)</option>
              <option value="96000">96.0 kHz (Masterização)</option>
            </select>
          </div>
        </section>

        {/* Loudness & Denoise */}
        <section className="rounded-lg border border-[#202937] bg-[#10141A] p-5 space-y-5">
          <h2 className="text-base font-semibold text-[#EDF1F7]">2. Loudness e remoção de ruído</h2>

          <div>
            <div className="flex items-center justify-between text-xs mb-2">
              <label htmlFor="dsp-lufs" className="text-[#B8C2D1]">
                Normalização integrada
              </label>
              <span className="font-mono tabular-nums text-[#16E2A8]">{loudnessTarget} LUFS</span>
            </div>
            <input
              id="dsp-lufs"
              type="range"
              min={-24}
              max={-9}
              step={1}
              value={loudnessTarget}
              onChange={(e) => setLoudnessTarget(Number(e.target.value))}
              className="w-full studio-range"
            />
            <div className="flex justify-between text-[11px] font-mono text-[#6E7C91] mt-1">
              <span>-23 Broadcast</span>
              <span>-16 Podcast</span>
              <span>-14 Web</span>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-2">
              <label htmlFor="dsp-denoise" className="text-[#B8C2D1]">
                Atenuação de ruído estacionário
              </label>
              <span className="font-mono tabular-nums text-[#16E2A8]">{noiseReductionDb} dB</span>
            </div>
            <input
              id="dsp-denoise"
              type="range"
              min={0}
              max={30}
              step={1}
              value={noiseReductionDb}
              onChange={(e) => setNoiseReductionDb(Number(e.target.value))}
              className="w-full studio-range"
            />
          </div>
        </section>

        {/* Silence Trim, Pitch & Speed */}
        <section className="rounded-lg border border-[#202937] bg-[#10141A] p-5 space-y-4">
          <h2 className="text-base font-semibold text-[#EDF1F7]">
            3. Silêncios, pitch e velocidade
          </h2>

          <label className="flex items-center justify-between text-xs text-[#D1D8E3] cursor-pointer">
            <span>Corte automático de silêncios</span>
            <input
              type="checkbox"
              checked={trimSilence}
              onChange={(e) => setTrimSilence(e.target.checked)}
              className="h-4 w-4 accent-[#16E2A8]"
            />
          </label>

          {trimSilence && (
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label htmlFor="dsp-thresh" className="text-[#8C99AD]">
                  Limiar de silêncio
                </label>
                <span className="font-mono tabular-nums text-[#EDF1F7]">
                  {silenceThresholdDb} dB
                </span>
              </div>
              <input
                id="dsp-thresh"
                type="range"
                min={-60}
                max={-20}
                value={silenceThresholdDb}
                onChange={(e) => setSilenceThresholdDb(Number(e.target.value))}
                className="w-full studio-range"
              />
            </div>
          )}

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="dsp-pitch" className="text-[#B8C2D1]">
                Ajuste de pitch
              </label>
              <span className="font-mono tabular-nums text-[#16E2A8]">
                {pitchSemitones > 0 ? `+${pitchSemitones}` : pitchSemitones} st
              </span>
            </div>
            <input
              id="dsp-pitch"
              type="range"
              min={-12}
              max={12}
              value={pitchSemitones}
              onChange={(e) => setPitchSemitones(Number(e.target.value))}
              className="w-full studio-range"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="dsp-speed" className="text-[#B8C2D1]">
                Velocidade (preservando formantes)
              </label>
              <span className="font-mono tabular-nums text-[#16E2A8]">
                {speedMultiplier.toFixed(2)}x
              </span>
            </div>
            <input
              id="dsp-speed"
              type="range"
              min={0.5}
              max={1.75}
              step={0.05}
              value={speedMultiplier}
              onChange={(e) => setSpeedMultiplier(Number(e.target.value))}
              className="w-full studio-range"
            />
          </div>
        </section>
      </div>
    </div>
  );
};
