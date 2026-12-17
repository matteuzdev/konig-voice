import React, { useState } from 'react';
import { BookmarkPlus, Check, PlayCircle } from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import { WaveformPlayer } from '../../components/common/WaveformPlayer';

interface VoiceDesignModuleProps {
  onNotify: (title: string, description?: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
  onDataChanged: () => void;
}

interface DesignPreset {
  id: string;
  label: string;
  prompt: string;
  age: number;
  pitch: number;
  pace: number;
  emotion: string;
  accent: string;
}

const PRESETS: DesignPreset[] = [
  {
    id: 'documentario',
    label: 'Documentário',
    prompt: 'Voz calma e segura, articulação clara, projeção de estúdio próxima ao microfone.',
    age: 42,
    pitch: -2,
    pace: 0.94,
    emotion: 'caloroso',
    accent: 'Sudeste Neutro',
  },
  {
    id: 'comercial',
    label: 'Comercial Direto',
    prompt: 'Ritmo confiante e objetivo, dicção nítida para filmes institucionais e apresentações.',
    age: 33,
    pitch: 0,
    pace: 1.06,
    emotion: 'firme',
    accent: 'Paulistano',
  },
  {
    id: 'narrativa',
    label: 'Ficção Expressiva',
    prompt: 'Variação dinâmica acentuada, respiração natural e presença intimista para diálogos.',
    age: 27,
    pitch: 2,
    pace: 1.02,
    emotion: 'entusiasmado',
    accent: 'Nordeste Suave',
  },
  {
    id: 'atendimento',
    label: 'Guia Técnico',
    prompt: 'Tom acolhedor e estável, excelente inteligibilidade para tutoriais e treinamentos.',
    age: 36,
    pitch: 1,
    pace: 0.98,
    emotion: 'neutro',
    accent: 'Sul Neutro',
  },
];

const VARIATIONS = [
  {
    id: 'A',
    title: 'Variação A · Foco em presença',
    note: 'Leve reforço médio-grave e cadência estável',
    peaks: [0.22, 0.56, 0.78, 0.64, 0.82, 0.51, 0.39, 0.74, 0.88, 0.58, 0.42, 0.69, 0.73, 0.47, 0.33, 0.61],
    durationSec: 7.4,
  },
  {
    id: 'B',
    title: 'Variação B · Articulação aberta',
    note: 'Transientes mais nítidos e ritmo ligeiramente ágil',
    peaks: [0.31, 0.44, 0.85, 0.52, 0.69, 0.91, 0.48, 0.63, 0.77, 0.41, 0.72, 0.84, 0.56, 0.39, 0.67, 0.49],
    durationSec: 7.1,
  },
  {
    id: 'C',
    title: 'Variação C · Intimista de estúdio',
    note: 'Dinâmica suave com pausas naturais prolongadas',
    peaks: [0.18, 0.39, 0.58, 0.66, 0.49, 0.72, 0.61, 0.35, 0.54, 0.68, 0.52, 0.41, 0.63, 0.57, 0.36, 0.28],
    durationSec: 7.9,
  },
];

export const VoiceDesignModule: React.FC<VoiceDesignModuleProps> = ({
  onNotify,
  onDataChanged,
}) => {
  const [prompt, setPrompt] = useState(PRESETS[0].prompt);
  const [voiceName, setVoiceName] = useState('Voz Design Estúdio 01');
  const [age, setAge] = useState(PRESETS[0].age);
  const [pitch, setPitch] = useState(PRESETS[0].pitch);
  const [pace, setPace] = useState(PRESETS[0].pace);
  const [emotion, setEmotion] = useState(PRESETS[0].emotion);
  const [accent, setAccent] = useState(PRESETS[0].accent);
  const [selectedVariation, setSelectedVariation] = useState<'A' | 'B' | 'C'>('A');
  const [saving, setSaving] = useState(false);

  const applyPreset = (p: DesignPreset) => {
    setPrompt(p.prompt);
    setAge(p.age);
    setPitch(p.pitch);
    setPace(p.pace);
    setEmotion(p.emotion);
    setAccent(p.accent);
    onNotify(`Preset "${p.label}" aplicado`, 'Ajuste fino disponível nos controles paramétricos.', 'info');
  };

  const handleSaveToGallery = async () => {
    if (voiceName.trim().length < 2) {
      onNotify('Nome obrigatório', 'Informe um nome para salvar o perfil na galeria.', 'warning');
      return;
    }
    setSaving(true);
    try {
      await apiClient.createVoice({
        name: `${voiceName.trim()} (Var. ${selectedVariation})`,
        origin: 'design',
        language: 'pt-BR',
        accent,
        gender: 'neutra',
        ageGroup: age < 30 ? 'jovem' : age > 48 ? 'madura' : 'adulta',
        useCase: 'Design Paramétrico',
        licenseType: 'comercial',
        description: prompt.trim() || 'Perfil desenhado no estúdio KONIG Voice.',
        parameters: { age, pitch, pace, emotion, accent },
      });
      onDataChanged();
      onNotify(
        'Voz salva na Galeria',
        `A variação ${selectedVariation} foi gravada no catálogo do workspace.`,
        'success'
      );
    } catch (err) {
      onNotify('Erro ao salvar voz', err instanceof Error ? err.message : 'Falha na API.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateVariations = async () => {
    setSaving(true);
    try {
      const res = await apiClient.createJob({
        module: 'voice-design',
        title: `Design de voz · Variações A/B/C (${voiceName.trim() || 'Sem título'})`,
        engineId: 'eng_chatterbox_mit',
        estimatedCredits: 45,
        payload: { prompt, age, pitch, pace, emotion, accent },
      });
      onDataChanged();
      onNotify(
        'Solicitação registrada na fila',
        res.job.statusMessage,
        res.job.status === 'awaiting_integration' ? 'warning' : 'success'
      );
    } catch (err) {
      onNotify('Erro ao enfileirar síntese', err instanceof Error ? err.message : 'Falha na API.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#8C99AD]">Síntese Paramétrica · Chatterbox (MIT)</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#EDF1F7] mt-1">Design de voz</h1>
          <p className="text-sm text-[#8C99AD] mt-1.5 max-w-2xl">
            Descreva o timbre desejado, calibre parâmetros acústicos e compare variações A/B/C lado a lado antes de salvar na galeria.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p)}
              className="h-9 px-3 rounded-md border border-[#202937] bg-[#10141A] text-xs font-medium text-[#B8C2D1] hover:text-[#EDF1F7] hover:border-[#16E2A8] transition-colors whitespace-nowrap cursor-pointer"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Prompt & Sliders */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 rounded-lg border border-[#202937] bg-[#10141A] p-5 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="design-name" className="block text-xs font-medium text-[#B8C2D1]">
              Nome do perfil
            </label>
            <input
              id="design-name"
              type="text"
              value={voiceName}
              onChange={(e) => setVoiceName(e.target.value)}
              className="w-full h-10 px-3 rounded-md border border-[#253142] bg-[#0C0F14] text-sm text-[#EDF1F7]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="design-prompt" className="block text-xs font-medium text-[#B8C2D1]">
              Descrição da voz em texto livre
            </label>
            <textarea
              id="design-prompt"
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Descreva timbre, idade aparente, intenção emocional, cadência e estilo de locução..."
              className="w-full p-3 rounded-md border border-[#253142] bg-[#0C0F14] text-sm text-[#EDF1F7] placeholder:text-[#6E7C91]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={handleGenerateVariations}
              className="h-10 px-4 rounded-md bg-[#16E2A8] text-[#07130F] text-sm font-semibold hover:bg-[#2FF0B8] transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <PlayCircle className="w-4 h-4" />
              Gerar variações A/B/C (45 créditos)
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveToGallery}
              className="h-10 px-4 rounded-md border border-[#253142] bg-[#141A23] text-sm font-medium text-[#EDF1F7] hover:border-[#16E2A8] transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <BookmarkPlus className="w-4 h-4 text-[#16E2A8]" />
              Salvar variação {selectedVariation} na galeria
            </button>
          </div>
        </section>

        <section className="lg:col-span-6 rounded-lg border border-[#202937] bg-[#10141A] p-5 space-y-5">
          <h2 className="text-base font-semibold text-[#EDF1F7]">Controles acústicos</h2>

          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <label htmlFor="slider-age" className="text-[#B8C2D1] font-medium">
                  Idade vocal aparente
                </label>
                <span className="font-mono tabular-nums text-[#16E2A8]">{age} anos</span>
              </div>
              <input
                id="slider-age"
                type="range"
                min={18}
                max={75}
                value={age}
                onChange={(e) => setAge(Number(e.target.value))}
                className="w-full studio-range"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <label htmlFor="slider-pitch" className="text-[#B8C2D1] font-medium">
                  Tom (Pitch)
                </label>
                <span className="font-mono tabular-nums text-[#16E2A8]">
                  {pitch > 0 ? `+${pitch}` : pitch} st
                </span>
              </div>
              <input
                id="slider-pitch"
                type="range"
                min={-12}
                max={12}
                value={pitch}
                onChange={(e) => setPitch(Number(e.target.value))}
                className="w-full studio-range"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <label htmlFor="slider-pace" className="text-[#B8C2D1] font-medium">
                  Ritmo (Velocidade)
                </label>
                <span className="font-mono tabular-nums text-[#16E2A8]">{pace.toFixed(2)}x</span>
              </div>
              <input
                id="slider-pace"
                type="range"
                min={0.7}
                max={1.4}
                step={0.02}
                value={pace}
                onChange={(e) => setPace(Number(e.target.value))}
                className="w-full studio-range"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div className="space-y-1.5">
                <label htmlFor="select-emotion" className="block text-xs font-medium text-[#B8C2D1]">
                  Emoção base
                </label>
                <select
                  id="select-emotion"
                  value={emotion}
                  onChange={(e) => setEmotion(e.target.value)}
                  className="w-full h-10 px-3 rounded-md border border-[#253142] bg-[#0C0F14] text-sm text-[#EDF1F7]"
                >
                  <option value="neutro">Neutro</option>
                  <option value="caloroso">Caloroso</option>
                  <option value="firme">Firme / Executivo</option>
                  <option value="entusiasmado">Entusiasmado</option>
                  <option value="tenso">Tenso / Dramático</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="select-accent" className="block text-xs font-medium text-[#B8C2D1]">
                  Sotaque regional
                </label>
                <select
                  id="select-accent"
                  value={accent}
                  onChange={(e) => setAccent(e.target.value)}
                  className="w-full h-10 px-3 rounded-md border border-[#253142] bg-[#0C0F14] text-sm text-[#EDF1F7]"
                >
                  <option value="Sudeste Neutro">Sudeste Neutro</option>
                  <option value="Paulistano">Paulistano</option>
                  <option value="Carioca Suave">Carioca Suave</option>
                  <option value="Nordeste Suave">Nordeste Suave</option>
                  <option value="Sul Neutro">Sul Neutro</option>
                </select>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Side-by-side A/B/C comparison */}
      <section aria-labelledby="variations-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 id="variations-heading" className="text-lg font-semibold text-[#EDF1F7]">
            Comparação de variações A / B / C
          </h2>
          <span className="text-xs text-[#8C99AD]">
            Selecionada para salvar: Variação {selectedVariation}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {VARIATIONS.map((v) => {
            const isSelected = selectedVariation === v.id;
            return (
              <div
                key={v.id}
                className={`rounded-lg border p-4 space-y-3 transition-colors ${
                  isSelected
                    ? 'border-[#16E2A8] bg-[#121A20]'
                    : 'border-[#202937] bg-[#10141A]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#EDF1F7]">{v.title}</p>
                    <p className="text-xs text-[#8C99AD] mt-0.5">{v.note}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedVariation(v.id as 'A' | 'B' | 'C')}
                    aria-pressed={isSelected}
                    className={`h-8 px-3 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0 ${
                      isSelected
                        ? 'bg-[#16E2A8] text-[#07130F]'
                        : 'border border-[#253142] text-[#B8C2D1] hover:text-[#EDF1F7]'
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5" />}
                    {isSelected ? 'Selecionada' : 'Escolher'}
                  </button>
                </div>

                <WaveformPlayer
                  peaks={v.peaks}
                  durationSec={v.durationSec}
                  label={`Prévia ${v.id}`}
                  compact
                  onPlayNotice={() =>
                    onNotify(
                      `Prévia visual da Variação ${v.id}`,
                      'A síntese real de áudio será servida pelo adaptador GPU Chatterbox (MIT).',
                      'info'
                    )
                  }
                />
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
