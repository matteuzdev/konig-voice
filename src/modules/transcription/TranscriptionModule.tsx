import React, { useEffect, useRef, useState } from 'react';
import { Download, Mic, Save, Square, Upload } from 'lucide-react';
import { exportTranscription, formatTimecode } from '../../../shared/studioLogic';
import type { TranscriptionRecord, TranscriptionSegment } from '../../../shared/types';
import { apiClient } from '../../services/apiClient';
import {
  DataStateView,
  StateInspectorControl,
  type ViewDisplayState,
} from '../../components/common/DataStateView';

interface TranscriptionModuleProps {
  onNotify: (title: string, description?: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
  onDataChanged: () => void;
}

export const TranscriptionModule: React.FC<TranscriptionModuleProps> = ({
  onNotify,
  onDataChanged,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [records, setRecords] = useState<TranscriptionRecord[]>([]);
  const [activeId, setActiveId] = useState<string>('');
  const [segments, setSegments] = useState<TranscriptionSegment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [inspectState, setInspectState] = useState<ViewDisplayState>('populated');
  const [saving, setSaving] = useState(false);
  const [recording, setRecording] = useState(false);

  const loadTranscriptions = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.getTranscriptions();
      setRecords(res.transcriptions);
      if (res.transcriptions.length > 0) {
        setActiveId(res.transcriptions[0].id);
        setSegments(res.transcriptions[0].segments);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar transcrições.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTranscriptions();
  }, []);

  const activeRecord = records.find((r) => r.id === activeId) || records[0];

  const handleUploadAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const ticket = await apiClient.uploadAudioToR2(file, 'transcription');
      const job = await apiClient.createJob({
        module: 'transcription',
        title: `Transcrição & Diarização · ${file.name}`,
        engineId: 'eng_transcricao_diarizacao',
        estimatedCredits: 30,
        payload: { r2Key: ticket.r2Key, fileName: file.name },
      });
      onDataChanged();
      onNotify(
        'Arquivo enviado ao Cloudflare R2',
        job.job.statusMessage,
        job.job.status === 'awaiting_integration' ? 'warning' : 'success'
      );
    } catch (err) {
      onNotify('Falha no upload', err instanceof Error ? err.message : 'Erro ao enviar áudio.', 'error');
    }
  };

  const handleSaveEdits = async () => {
    if (!activeRecord) return;
    setSaving(true);
    try {
      await apiClient.updateTranscription(activeRecord.id, segments);
      onNotify('Transcrição salva', 'Edições diarizadas gravadas na API.', 'success');
    } catch (err) {
      onNotify('Erro ao salvar', err instanceof Error ? err.message : 'Falha ao salvar.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = (format: 'srt' | 'vtt' | 'txt' | 'docx-xml') => {
    const result = exportTranscription(
      segments,
      format,
      activeRecord?.title || 'transcricao-konig-voice'
    );
    const blob = new Blob([result.content], { type: result.mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `konig-voice-transcricao.${result.extension}`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(
      `Exportação ${format.toUpperCase()} gerada`,
      `Arquivo pronto com ${segments.length} segmentos diarizados.`,
      'success'
    );
  };

  const effectiveState: ViewDisplayState =
    inspectState !== 'populated'
      ? inspectState
      : loading
      ? 'loading'
      : error
      ? 'error'
      : records.length === 0
      ? 'empty'
      : 'populated';

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#8C99AD]">ASR & Diarização por Locutor · Exportação SRT/VTT/TXT/DOCX</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#EDF1F7] mt-1">Transcrição</h1>
          <p className="text-sm text-[#8C99AD] mt-1.5 max-w-2xl">
            Envie áudio ao Cloudflare R2 ou grave uma entrada, revise falas diarizadas com timestamps e nível de confiança e exporte em formatos padrão.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StateInspectorControl value={inspectState} onChange={setInspectState} />
          <button
            type="button"
            onClick={() => {
              setRecording((r) => !r);
              onNotify(
                recording ? 'Gravação encerrada' : 'Gravação iniciada (modo interface)',
                'A transcrição automática real depende do motor ASR conectado ao Worker.',
                'info'
              );
            }}
            className={`h-9 px-3 rounded-md border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              recording
                ? 'border-[#E55353] bg-[#241215] text-[#EDF1F7]'
                : 'border-[#253142] bg-[#10141A] text-[#EDF1F7] hover:border-[#16E2A8]'
            }`}
          >
            {recording ? <Square className="w-3.5 h-3.5 text-[#E55353]" /> : <Mic className="w-3.5 h-3.5 text-[#16E2A8]" />}
            {recording ? 'Parar' : 'Gravar'}
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="h-9 px-3 rounded-md bg-[#16E2A8] text-[#07130F] text-xs font-semibold hover:bg-[#2FF0B8] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            Enviar áudio (R2)
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="audio/*,video/*"
            onChange={handleUploadAudio}
            className="sr-only"
            aria-label="Selecionar arquivo para transcrição"
          />
        </div>
      </div>

      <DataStateView
        state={effectiveState}
        emptyTitle="Nenhuma transcrição disponível"
        emptyDescription="Envie um arquivo de áudio ou vídeo para gerar segmentos diarizados com timestamps."
        emptyActionLabel="Enviar primeiro áudio"
        onEmptyAction={() => fileRef.current?.click()}
        errorMessage={error || undefined}
        onRetry={loadTranscriptions}
      >
        {activeRecord && (
          <div className="space-y-5">
            {/* Toolbar */}
            <div className="rounded-lg border border-[#202937] bg-[#10141A] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-[#EDF1F7]">{activeRecord.title}</h2>
                <p className="text-xs text-[#8C99AD] font-mono tabular-nums mt-0.5">
                  {activeRecord.language} · {formatTimecode(activeRecord.durationSeconds)} ·{' '}
                  {segments.length} segmentos diarizados
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveEdits}
                  className="h-9 px-3.5 rounded-md bg-[#16E2A8] text-[#07130F] text-xs font-semibold hover:bg-[#2FF0B8] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  {saving ? 'Salvando...' : 'Salvar edição'}
                </button>
                {(['srt', 'vtt', 'txt', 'docx-xml'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => handleExport(fmt)}
                    className="h-9 px-3 rounded-md border border-[#253142] bg-[#0C0F14] text-xs font-mono text-[#B8C2D1] hover:text-[#EDF1F7] hover:border-[#16E2A8] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 text-[#16E2A8]" />
                    {fmt === 'docx-xml' ? 'DOCX' : fmt.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            {/* Diarized Segments */}
            <div className="space-y-3">
              {segments.map((seg) => {
                const confPct = Math.round(seg.confidence * 100);
                const confColor =
                  confPct >= 95
                    ? 'text-[#16E2A8]'
                    : confPct >= 88
                    ? 'text-[#B8C2D1]'
                    : 'text-[#E5A93C]';

                return (
                  <div
                    key={seg.id}
                    className="rounded-lg border border-[#202937] bg-[#10141A] p-4 grid grid-cols-1 lg:grid-cols-12 gap-4"
                  >
                    <div className="lg:col-span-3 space-y-2">
                      <input
                        type="text"
                        value={seg.speaker}
                        aria-label="Identificação do locutor"
                        onChange={(e) =>
                          setSegments((prev) =>
                            prev.map((item) =>
                              item.id === seg.id ? { ...item, speaker: e.target.value } : item
                            )
                          )
                        }
                        className="w-full h-9 px-2.5 rounded border border-[#253142] bg-[#0C0F14] text-xs font-medium text-[#EDF1F7]"
                      />
                      <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                        <span className="text-[#8C99AD]">
                          {formatTimecode(seg.startSec)} – {formatTimecode(seg.endSec)}
                        </span>
                        <span className={confColor}>Confiança {confPct}%</span>
                      </div>
                    </div>

                    <div className="lg:col-span-9">
                      <textarea
                        rows={2}
                        value={seg.text}
                        aria-label={`Texto transcrito de ${seg.speaker}`}
                        onChange={(e) =>
                          setSegments((prev) =>
                            prev.map((item) =>
                              item.id === seg.id ? { ...item, text: e.target.value } : item
                            )
                          )
                        }
                        className="w-full p-2.5 rounded border border-[#253142] bg-[#0C0F14] text-sm text-[#EDF1F7]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </DataStateView>
    </div>
  );
};
