import React, { useMemo, useState } from 'react';
import { Plus, Send, Trash2 } from 'lucide-react';
import { DEMO_STORY_LINES } from '../../../backend/data/demoSeed';
import type { StoryLine, VoiceProfile } from '../../../shared/types';
import { apiClient } from '../../services/apiClient';
import { WaveformPlayer } from '../../components/common/WaveformPlayer';

interface StoriesModuleProps {
  voices: VoiceProfile[];
  onNotify: (title: string, description?: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
  onDataChanged: () => void;
}

const EMOTIONS: Array<{ value: StoryLine['emotion']; label: string }> = [
  { value: 'neutro', label: 'Neutro' },
  { value: 'caloroso', label: 'Caloroso' },
  { value: 'firme', label: 'Firme' },
  { value: 'entusiasmado', label: 'Entusiasmado' },
  { value: 'tenso', label: 'Tenso' },
  { value: 'melancolico', label: 'Melancólico' },
];

export const StoriesModule: React.FC<StoriesModuleProps> = ({
  voices,
  onNotify,
  onDataChanged,
}) => {
  const [scriptTitle, setScriptTitle] = useState('Episódio Piloto — Estúdio Narrativo');
  const [lines, setLines] = useState<StoryLine[]>(DEMO_STORY_LINES);
  const [selectedScene, setSelectedScene] = useState<string>('todas');
  const [submitting, setSubmitting] = useState(false);

  const scenes = useMemo(() => {
    const unique = Array.from(new Set(lines.map((l) => l.scene)));
    return unique;
  }, [lines]);

  const visibleLines =
    selectedScene === 'todas' ? lines : lines.filter((l) => l.scene === selectedScene);

  const updateLine = (id: string, patch: Partial<StoryLine>) => {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const addLine = () => {
    const targetScene =
      selectedScene === 'todas'
        ? scenes[scenes.length - 1] || 'Cena 01 — Abertura'
        : selectedScene;
    const next: StoryLine = {
      id: `st_${Date.now()}`,
      scene: targetScene,
      character: 'Novo Personagem',
      voiceId: voices[0]?.id || '',
      emotion: 'neutro',
      text: '',
      pauseMs: 350,
    };
    setLines((prev) => [...prev, next]);
  };

  const addScene = () => {
    const num = String(scenes.length + 1).padStart(2, '0');
    const sceneName = `Cena ${num} — Novo Capítulo`;
    setLines((prev) => [
      ...prev,
      {
        id: `st_${Date.now()}`,
        scene: sceneName,
        character: 'Narradora',
        voiceId: voices[0]?.id || '',
        emotion: 'neutro',
        text: 'Nova cena adicionada ao roteiro.',
        pauseMs: 400,
      },
    ]);
    setSelectedScene(sceneName);
  };

  const removeLine = (id: string) => {
    setLines((prev) => prev.filter((l) => l.id !== id));
  };

  const handleRenderStory = async () => {
    setSubmitting(true);
    try {
      const proj = await apiClient.createProject({
        module: 'stories',
        title: scriptTitle.trim() || 'Roteiro Multi-Personagem',
        description: `${scenes.length} cenas · ${lines.length} falas com direção emocional`,
        payload: { scenes: scenes.length, lines },
      });
      const res = await apiClient.createJob({
        module: 'stories',
        title: `Histórias · ${scriptTitle.trim()} (${lines.length} falas)`,
        engineId: 'eng_chatterbox_mit',
        projectId: proj.project.id,
        estimatedCredits: Math.max(45, lines.length * 15),
        payload: { lines },
      });
      onDataChanged();
      onNotify(
        'Roteiro enviado à fila',
        res.job.statusMessage,
        res.job.status === 'awaiting_integration' ? 'warning' : 'success'
      );
    } catch (err) {
      onNotify('Erro ao enviar roteiro', err instanceof Error ? err.message : 'Falha na API.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#8C99AD]">Roteiro Multi-Personagem · Chatterbox (MIT)</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#EDF1F7] mt-1">Histórias</h1>
          <p className="text-sm text-[#8C99AD] mt-1.5 max-w-2xl">
            Organize cenas e capítulos, atribua vozes e emoções por fala e acompanhe a prévia da cadência do diálogo.
          </p>
        </div>

        <button
          type="button"
          disabled={submitting || lines.length === 0}
          onClick={handleRenderStory}
          className="h-10 px-4 rounded-md bg-[#16E2A8] text-[#07130F] text-sm font-semibold hover:bg-[#2FF0B8] transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap self-start md:self-auto disabled:opacity-50"
        >
          <Send className="w-4 h-4" />
          {submitting ? 'Enfileirando...' : 'Renderizar roteiro na fila'}
        </button>
      </div>

      {/* Script Header + Scene Tabs */}
      <section className="rounded-lg border border-[#202937] bg-[#10141A] p-5 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-6 space-y-1.5">
            <label htmlFor="story-title" className="block text-xs font-medium text-[#B8C2D1]">
              Título da história / episódio
            </label>
            <input
              id="story-title"
              type="text"
              value={scriptTitle}
              onChange={(e) => setScriptTitle(e.target.value)}
              className="w-full h-10 px-3 rounded-md border border-[#253142] bg-[#0C0F14] text-sm text-[#EDF1F7]"
            />
          </div>
          <div className="lg:col-span-6 flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={addScene}
              className="h-10 px-3.5 rounded-md border border-[#253142] bg-[#141A23] text-xs font-medium text-[#EDF1F7] hover:border-[#16E2A8] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 text-[#16E2A8]" />
              Nova cena
            </button>
            <button
              type="button"
              onClick={addLine}
              className="h-10 px-3.5 rounded-md border border-[#253142] bg-[#141A23] text-xs font-medium text-[#EDF1F7] hover:border-[#16E2A8] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 text-[#16E2A8]" />
              Adicionar fala
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#202937]" role="tablist" aria-label="Filtro por cena">
          <button
            type="button"
            role="tab"
            aria-selected={selectedScene === 'todas'}
            onClick={() => setSelectedScene('todas')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              selectedScene === 'todas'
                ? 'bg-[#151D27] text-[#16E2A8]'
                : 'text-[#8C99AD] hover:text-[#EDF1F7]'
            }`}
          >
            Todas as cenas ({lines.length})
          </button>
          {scenes.map((scene) => (
            <button
              key={scene}
              type="button"
              role="tab"
              aria-selected={selectedScene === scene}
              onClick={() => setSelectedScene(scene)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                selectedScene === scene
                  ? 'bg-[#151D27] text-[#16E2A8]'
                  : 'text-[#8C99AD] hover:text-[#EDF1F7]'
              }`}
            >
              {scene}
            </button>
          ))}
        </div>
      </section>

      {/* Lines Editor */}
      <section className="space-y-3" aria-label="Falas do roteiro">
        {visibleLines.map((line, idx) => (
          <div
            key={line.id}
            className="rounded-lg border border-[#202937] bg-[#10141A] p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#8C99AD]">
              <span className="font-mono tabular-nums">
                #{String(idx + 1).padStart(2, '0')} · {line.scene}
              </span>
              <button
                type="button"
                onClick={() => removeLine(line.id)}
                aria-label={`Remover fala ${idx + 1} de ${line.character}`}
                className="text-[#8C99AD] hover:text-[#E55353] inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remover
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                value={line.character}
                aria-label="Personagem"
                onChange={(e) => updateLine(line.id, { character: e.target.value })}
                placeholder="Personagem"
                className="h-9 px-3 rounded border border-[#253142] bg-[#0C0F14] text-xs font-medium text-[#EDF1F7]"
              />

              <select
                aria-label={`Voz de ${line.character}`}
                value={line.voiceId}
                onChange={(e) => updateLine(line.id, { voiceId: e.target.value })}
                className="h-9 px-2.5 rounded border border-[#253142] bg-[#0C0F14] text-xs text-[#EDF1F7]"
              >
                {voices.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>

              <select
                aria-label={`Emoção da fala ${idx + 1}`}
                value={line.emotion}
                onChange={(e) =>
                  updateLine(line.id, { emotion: e.target.value as StoryLine['emotion'] })
                }
                className="h-9 px-2.5 rounded border border-[#253142] bg-[#0C0F14] text-xs text-[#EDF1F7]"
              >
                {EMOTIONS.map((em) => (
                  <option key={em.value} value={em.value}>
                    Emoção: {em.label}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-2">
                <label
                  htmlFor={`pause-${line.id}`}
                  className="text-xs text-[#8C99AD] whitespace-nowrap"
                >
                  Pausa (ms)
                </label>
                <input
                  id={`pause-${line.id}`}
                  type="number"
                  min={0}
                  max={3000}
                  step={50}
                  value={line.pauseMs}
                  onChange={(e) => updateLine(line.id, { pauseMs: Number(e.target.value) })}
                  className="w-full h-9 px-2.5 rounded border border-[#253142] bg-[#0C0F14] font-mono text-xs tabular-nums text-[#EDF1F7]"
                />
              </div>
            </div>

            <textarea
              rows={2}
              value={line.text}
              aria-label={`Texto da fala de ${line.character}`}
              onChange={(e) => updateLine(line.id, { text: e.target.value })}
              placeholder="Escreva a fala deste personagem..."
              className="w-full p-3 rounded border border-[#253142] bg-[#0C0F14] text-sm text-[#EDF1F7] placeholder:text-[#6E7C91]"
            />
          </div>
        ))}
      </section>

      {/* Story Preview Player */}
      <WaveformPlayer
        peaks={[0.24, 0.52, 0.77, 0.64, 0.38, 0.16, 0.69, 0.85, 0.72, 0.41, 0.21, 0.62, 0.81, 0.59, 0.34, 0.74, 0.88, 0.52, 0.27, 0.63, 0.49, 0.32]}
        durationSec={Math.max(12, lines.length * 6.5)}
        label={`Prévia da sequência · ${scriptTitle}`}
        subtitle={`${lines.length} falas encadeadas · síntese real via adaptador Chatterbox (MIT)`}
        onPlayNotice={() =>
          onNotify(
            'Prévia visual de roteiro',
            'O áudio final multi-personagem será renderizado após conectar CHATTERBOX_API_URL.',
            'info'
          )
        }
      />
    </div>
  );
};
