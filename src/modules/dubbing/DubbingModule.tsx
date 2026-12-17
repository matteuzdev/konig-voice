import React, { useRef, useState } from 'react';
import { Download, Plus, Upload } from 'lucide-react';
import { DEMO_DUBBING_SEGMENTS } from '../../../backend/data/demoSeed';
import { formatTimecode } from '../../../shared/studioLogic';
import type { DubbingSegment, VoiceProfile } from '../../../shared/types';
import { apiClient } from '../../services/apiClient';

interface DubbingModuleProps {
  voices: VoiceProfile[];
  onNotify: (title: string, description?: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
  onDataChanged: () => void;
}

export const DubbingModule: React.FC<DubbingModuleProps> = ({
  voices,
  onNotify,
  onDataChanged,
}) => {
  const mediaInputRef = useRef<HTMLInputElement | null>(null);
  const [projectTitle, setProjectTitle] = useState('Filme Institucional 2026 — Localização');
  const [sourceLang, setSourceLang] = useState('pt-BR');
  const [targetLang, setTargetLang] = useState('es-LA');
  const [lipSync, setLipSync] = useState(true);
  const [burnSubtitles, setBurnSubtitles] = useState(true);
  const [exportFormat, setExportFormat] = useState('mp4_h264');
  const [mediaFileName, setMediaFileName] = useState('video_institucional_master.mp4 (demo)');
  const [uploading, setUploading] = useState(false);
  const [segments, setSegments] = useState<DubbingSegment[]>(DEMO_DUBBING_SEGMENTS);
  const [submitting, setSubmitting] = useState(false);

  const totalTimelineSec = Math.max(
    30,
    segments.reduce((max, s) => Math.max(max, s.endSec), 0)
  );

  const handleUploadMedia = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const ticket = await apiClient.uploadAudioToR2(file, 'dubbing');
      setMediaFileName(file.name);
      onNotify('Mídia enviada para Cloudflare R2', `Chave assinada: ${ticket.r2Key}`, 'success');
    } catch (err) {
      onNotify('Falha no upload', err instanceof Error ? err.message : 'Formato inválido.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const updateSegment = (id: string, patch: Partial<DubbingSegment>) => {
    setSegments((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const addSegment = () => {
    const lastEnd = segments.length > 0 ? segments[segments.length - 1].endSec : 0;
    const next: DubbingSegment = {
      id: `dub_${Date.now()}`,
      speaker: 'Novo Locutor',
      startSec: Number((lastEnd + 0.5).toFixed(1)),
      endSec: Number((lastEnd + 6.5).toFixed(1)),
      sourceText: 'Novo trecho de fala original.',
      translatedText: 'Nuevo segmento traducido para doblaje.',
      voiceId: voices[0]?.id || '',
    };
    setSegments((prev) => [...prev, next]);
  };

  const handleEnqueueDubbing = async () => {
    setSubmitting(true);
    try {
      const proj = await apiClient.createProject({
        module: 'dubbing',
        title: projectTitle.trim() || 'Projeto de Dublagem',
        description: `${sourceLang} → ${targetLang} · ${segments.length} segmentos · sincronia labial ${
          lipSync ? 'ativa' : 'desativada'
        }`,
        priority: 'alta',
        payload: { sourceLang, targetLang, lipSync, burnSubtitles, exportFormat, segments },
      });

      const jobRes = await apiClient.createJob({
        module: 'dubbing',
        title: `Dublagem · ${projectTitle.trim()} (${sourceLang} → ${targetLang})`,
        engineId: 'eng_dublagem_pipeline',
        priority: 'alta',
        projectId: proj.project.id,
        estimatedCredits: 180,
        payload: { sourceLang, targetLang, lipSync, burnSubtitles, exportFormat },
      });

      onDataChanged();
      onNotify(
        'Projeto de dublagem enfileirado',
        jobRes.job.statusMessage,
        jobRes.job.status === 'awaiting_integration' ? 'warning' : 'success'
      );
    } catch (err) {
      onNotify('Erro ao enfileirar dublagem', err instanceof Error ? err.message : 'Falha na API.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#8C99AD]">Localização Multilíngue · Timeline por Locutor</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#EDF1F7] mt-1">Dublagem</h1>
          <p className="text-sm text-[#8C99AD] mt-1.5 max-w-2xl">
            Suba vídeo ou áudio para o R2, configure idiomas, sincronia labial, vozes por locutor e opções de legendas e exportação.
          </p>
        </div>

        <button
          type="button"
          disabled={submitting}
          onClick={handleEnqueueDubbing}
          className="h-10 px-4 rounded-md bg-[#16E2A8] text-[#07130F] text-sm font-semibold hover:bg-[#2FF0B8] transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap self-start md:self-auto disabled:opacity-50"
        >
          <Download className="w-4 h-4" />
          {submitting ? 'Enfileirando...' : 'Enfileirar dublagem e exportação'}
        </button>
      </div>

      {/* Config panel */}
      <section className="rounded-lg border border-[#202937] bg-[#10141A] p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="space-y-1.5 md:col-span-2">
          <label htmlFor="dub-title" className="block text-xs font-medium text-[#B8C2D1]">
            Título do projeto
          </label>
          <input
            id="dub-title"
            type="text"
            value={projectTitle}
            onChange={(e) => setProjectTitle(e.target.value)}
            className="w-full h-10 px-3 rounded-md border border-[#253142] bg-[#0C0F14] text-sm text-[#EDF1F7]"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="dub-source" className="block text-xs font-medium text-[#B8C2D1]">
            Idioma de origem
          </label>
          <select
            id="dub-source"
            value={sourceLang}
            onChange={(e) => setSourceLang(e.target.value)}
            className="w-full h-10 px-3 rounded-md border border-[#253142] bg-[#0C0F14] text-sm text-[#EDF1F7]"
          >
            <option value="pt-BR">Português (Brasil)</option>
            <option value="en-US">Inglês (EUA)</option>
            <option value="es-LA">Espanhol (Latam)</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="dub-target" className="block text-xs font-medium text-[#B8C2D1]">
            Idioma de destino
          </label>
          <select
            id="dub-target"
            value={targetLang}
            onChange={(e) => setTargetLang(e.target.value)}
            className="w-full h-10 px-3 rounded-md border border-[#253142] bg-[#0C0F14] text-sm text-[#EDF1F7]"
          >
            <option value="es-LA">Espanhol (Latam)</option>
            <option value="en-US">Inglês (EUA)</option>
            <option value="pt-BR">Português (Brasil)</option>
            <option value="fr-FR">Francês</option>
          </select>
        </div>

        <div className="md:col-span-2 flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            disabled={uploading}
            onClick={() => mediaInputRef.current?.click()}
            className="h-10 px-3.5 rounded-md border border-[#253142] bg-[#141A23] text-xs font-medium text-[#EDF1F7] hover:border-[#16E2A8] transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5 text-[#16E2A8]" />
            {uploading ? 'Enviando...' : 'Enviar vídeo/áudio (R2)'}
          </button>
          <input
            ref={mediaInputRef}
            type="file"
            accept="video/*,audio/*"
            onChange={handleUploadMedia}
            className="sr-only"
            aria-label="Selecionar vídeo ou áudio para dublagem"
          />
          <span className="text-xs text-[#8C99AD] truncate max-w-xs">{mediaFileName}</span>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="dub-export" className="block text-xs font-medium text-[#B8C2D1]">
            Formato de exportação
          </label>
          <select
            id="dub-export"
            value={exportFormat}
            onChange={(e) => setExportFormat(e.target.value)}
            className="w-full h-10 px-3 rounded-md border border-[#253142] bg-[#0C0F14] text-sm text-[#EDF1F7]"
          >
            <option value="mp4_h264">MP4 Vídeo + Áudio Dublado</option>
            <option value="wav_stems">WAV Stems Separados (48kHz)</option>
            <option value="mp3_mix">MP3 Mixado + Legenda SRT/VTT</option>
          </select>
        </div>

        <div className="flex flex-col justify-center gap-2.5 text-sm">
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <span className="text-xs font-medium text-[#D1D8E3]">Sincronia labial</span>
            <input
              type="checkbox"
              checked={lipSync}
              onChange={(e) => setLipSync(e.target.checked)}
              className="h-4 w-4 accent-[#16E2A8]"
            />
          </label>
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <span className="text-xs font-medium text-[#D1D8E3]">Incluir legendas SRT/VTT</span>
            <input
              type="checkbox"
              checked={burnSubtitles}
              onChange={(e) => setBurnSubtitles(e.target.checked)}
              className="h-4 w-4 accent-[#16E2A8]"
            />
          </label>
        </div>
      </section>

      {/* Visual Timeline Track */}
      <section className="rounded-lg border border-[#202937] bg-[#10141A] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-[#EDF1F7]">Timeline visual de locutores</h2>
          <span className="font-mono text-xs tabular-nums text-[#8C99AD]">
            Duração total: {formatTimecode(totalTimelineSec)}
          </span>
        </div>

        <div className="space-y-2.5">
          {segments.map((seg) => {
            const leftPct = (seg.startSec / totalTimelineSec) * 100;
            const widthPct = Math.max(8, ((seg.endSec - seg.startSec) / totalTimelineSec) * 100);
            return (
              <div key={seg.id} className="grid grid-cols-12 items-center gap-3">
                <div className="col-span-4 sm:col-span-3 text-xs font-medium text-[#B8C2D1] truncate">
                  {seg.speaker}
                </div>
                <div className="col-span-8 sm:col-span-9 h-8 rounded bg-[#0C0F14] border border-[#1E2633] relative overflow-hidden">
                  <div
                    style={{ left: `${leftPct}%`, width: `${Math.min(100 - leftPct, widthPct)}%` }}
                    className="absolute top-1 bottom-1 rounded bg-[#16E2A8]/20 border border-[#16E2A8]/60 px-2 flex items-center"
                  >
                    <span className="font-mono text-[11px] tabular-nums text-[#EDF1F7] truncate">
                      {formatTimecode(seg.startSec)} – {formatTimecode(seg.endSec)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Editable Segments */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-[#EDF1F7]">
            Segmentos e tradução ({segments.length})
          </h2>
          <button
            type="button"
            onClick={addSegment}
            className="h-9 px-3 rounded-md border border-[#253142] bg-[#10141A] text-xs font-medium text-[#EDF1F7] hover:border-[#16E2A8] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#16E2A8]" />
            Adicionar segmento
          </button>
        </div>

        <div className="space-y-3">
          {segments.map((seg) => (
            <div
              key={seg.id}
              className="rounded-lg border border-[#202937] bg-[#10141A] p-4 grid grid-cols-1 lg:grid-cols-12 gap-4"
            >
              <div className="lg:col-span-3 space-y-2">
                <input
                  type="text"
                  value={seg.speaker}
                  aria-label="Nome do locutor"
                  onChange={(e) => updateSegment(seg.id, { speaker: e.target.value })}
                  className="w-full h-9 px-2.5 rounded border border-[#253142] bg-[#0C0F14] text-xs font-medium text-[#EDF1F7]"
                />
                <p className="font-mono text-xs tabular-nums text-[#8C99AD]">
                  {formatTimecode(seg.startSec)} → {formatTimecode(seg.endSec)}
                </p>
                <select
                  aria-label={`Voz atribuída para ${seg.speaker}`}
                  value={seg.voiceId}
                  onChange={(e) => updateSegment(seg.id, { voiceId: e.target.value })}
                  className="w-full h-9 px-2.5 rounded border border-[#253142] bg-[#0C0F14] text-xs text-[#EDF1F7]"
                >
                  {voices.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.language})
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-4 space-y-1">
                <span className="text-xs text-[#8C99AD]">Texto original ({sourceLang})</span>
                <textarea
                  rows={2}
                  value={seg.sourceText}
                  aria-label="Texto original do segmento"
                  onChange={(e) => updateSegment(seg.id, { sourceText: e.target.value })}
                  className="w-full p-2.5 rounded border border-[#253142] bg-[#0C0F14] text-sm text-[#B8C2D1]"
                />
              </div>

              <div className="lg:col-span-5 space-y-1">
                <span className="text-xs text-[#16E2A8]">Adaptação dublada ({targetLang})</span>
                <textarea
                  rows={2}
                  value={seg.translatedText}
                  aria-label="Texto traduzido do segmento"
                  onChange={(e) => updateSegment(seg.id, { translatedText: e.target.value })}
                  className="w-full p-2.5 rounded border border-[#253142] bg-[#0C0F14] text-sm text-[#EDF1F7]"
                />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
