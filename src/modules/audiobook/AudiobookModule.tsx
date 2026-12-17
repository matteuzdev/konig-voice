import React, { useState } from 'react';
import { BookOpen, Plus, Play, Trash2 } from 'lucide-react';
import {
  DEMO_AUDIOBOOK_CHAPTERS,
  DEMO_PRONUNCIATION_DICTIONARY,
} from '../../../backend/data/demoSeed';
import type { AudiobookChapter, PronunciationEntry, VoiceProfile } from '../../../shared/types';
import { apiClient } from '../../services/apiClient';
import { getJobStatusMeta } from '../../utils/statusLabels';

interface AudiobookModuleProps {
  voices: VoiceProfile[];
  onNotify: (title: string, description?: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
  onDataChanged: () => void;
}

export const AudiobookModule: React.FC<AudiobookModuleProps> = ({
  voices,
  onNotify,
  onDataChanged,
}) => {
  const [bookTitle, setBookTitle] = useState('Manual de Arquitetura Sonora');
  const [narratorId, setNarratorId] = useState(voices[0]?.id || 'voice_demo_clara');
  const [exportFormat, setExportFormat] = useState('wav_48k');
  const [chapters, setChapters] = useState<AudiobookChapter[]>(DEMO_AUDIOBOOK_CHAPTERS);
  const [selectedChapterId, setSelectedChapterId] = useState(DEMO_AUDIOBOOK_CHAPTERS[0].id);

  const [dictionary, setDictionary] = useState<PronunciationEntry[]>(
    DEMO_PRONUNCIATION_DICTIONARY
  );
  const [newTerm, setNewTerm] = useState('');
  const [newPhonetic, setNewPhonetic] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const activeChapter = chapters.find((c) => c.id === selectedChapterId) || chapters[0];

  const handleAddChapter = () => {
    const nextNum = chapters.length + 1;
    const ch: AudiobookChapter = {
      id: `chap_${Date.now()}`,
      number: nextNum,
      title: `Capítulo ${String(nextNum).padStart(2, '0')} — Novo Capítulo`,
      wordCount: 850,
      estimatedMinutes: 5.7,
      status: 'queued',
      progress: 0,
      textExcerpt: 'Insira aqui o texto completo do capítulo para renderização vocal.',
    };
    setChapters((prev) => [...prev, ch]);
    setSelectedChapterId(ch.id);
  };

  const handleUpdateChapterText = (textExcerpt: string) => {
    const words = textExcerpt.trim() ? textExcerpt.trim().split(/\s+/).length : 0;
    setChapters((prev) =>
      prev.map((c) =>
        c.id === activeChapter.id
          ? {
              ...c,
              textExcerpt,
              wordCount: Math.max(words, 1),
              estimatedMinutes: Number(Math.max(0.5, words / 150).toFixed(1)),
            }
          : c
      )
    );
  };

  const handleAddPronunciation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTerm.trim() || !newPhonetic.trim()) {
      onNotify('Campos obrigatórios', 'Informe o termo original e a pronúncia fonética.', 'warning');
      return;
    }
    setDictionary((prev) => [
      {
        id: `pron_${Date.now()}`,
        term: newTerm.trim(),
        phonetic: newPhonetic.trim(),
        notes: newNotes.trim() || 'Regra do livro',
      },
      ...prev,
    ]);
    setNewTerm('');
    setNewPhonetic('');
    setNewNotes('');
  };

  const handleRenderChapter = async (chap: AudiobookChapter) => {
    setSubmitting(true);
    try {
      const res = await apiClient.createJob({
        module: 'audiobook',
        title: `Audiobook · ${chap.title}`,
        engineId: 'eng_chatterbox_mit',
        estimatedCredits: Math.max(45, Math.round(chap.estimatedMinutes * 15)),
        payload: {
          bookTitle,
          chapterNumber: chap.number,
          narratorId,
          exportFormat,
          dictionaryCount: dictionary.length,
        },
      });
      setChapters((prev) =>
        prev.map((c) =>
          c.id === chap.id ? { ...c, status: res.job.status, progress: res.job.progress } : c
        )
      );
      onDataChanged();
      onNotify(
        'Capítulo enviado para fila de renderização',
        res.job.statusMessage,
        res.job.status === 'awaiting_integration' ? 'warning' : 'success'
      );
    } catch (err) {
      onNotify('Erro ao renderizar capítulo', err instanceof Error ? err.message : 'Falha na API.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#8C99AD]">Produção de Longa Duração · Capítulos e Pronúncia</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#EDF1F7] mt-1">Audiobook</h1>
          <p className="text-sm text-[#8C99AD] mt-1.5 max-w-2xl">
            Estruture capítulos, defina a voz do narrador, personalize o dicionário de pronúncia e acompanhe o progresso da fila por capítulo.
          </p>
        </div>

        <button
          type="button"
          onClick={handleAddChapter}
          className="h-10 px-4 rounded-md border border-[#253142] bg-[#10141A] text-sm font-medium text-[#EDF1F7] hover:border-[#16E2A8] transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap self-start md:self-auto"
        >
          <Plus className="w-4 h-4 text-[#16E2A8]" />
          Adicionar capítulo
        </button>
      </div>

      {/* Book Settings */}
      <section className="rounded-lg border border-[#202937] bg-[#10141A] p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="abk-title" className="block text-xs font-medium text-[#B8C2D1]">
            Título da obra
          </label>
          <input
            id="abk-title"
            type="text"
            value={bookTitle}
            onChange={(e) => setBookTitle(e.target.value)}
            className="w-full h-10 px-3 rounded-md border border-[#253142] bg-[#0C0F14] text-sm text-[#EDF1F7]"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="abk-narrator" className="block text-xs font-medium text-[#B8C2D1]">
            Voz do narrador
          </label>
          <select
            id="abk-narrator"
            value={narratorId}
            onChange={(e) => setNarratorId(e.target.value)}
            className="w-full h-10 px-3 rounded-md border border-[#253142] bg-[#0C0F14] text-sm text-[#EDF1F7]"
          >
            {voices.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name} ({v.language})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="abk-format" className="block text-xs font-medium text-[#B8C2D1]">
            Formato de exportação
          </label>
          <select
            id="abk-format"
            value={exportFormat}
            onChange={(e) => setExportFormat(e.target.value)}
            className="w-full h-10 px-3 rounded-md border border-[#253142] bg-[#0C0F14] text-sm text-[#EDF1F7]"
          >
            <option value="wav_48k">WAV Master 48kHz / 24-bit</option>
            <option value="mp3_320">MP3 320 kbps (-16 LUFS)</option>
            <option value="m4b_chapters">M4B com marcadores de capítulo</option>
            <option value="flac_lossless">FLAC Sem Perdas</option>
          </select>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Chapter Queue & Progress */}
        <section className="lg:col-span-7 space-y-4">
          <h2 className="text-base font-semibold text-[#EDF1F7]">
            Capítulos e fila de renderização ({chapters.length})
          </h2>

          <div className="space-y-3">
            {chapters.map((ch) => {
              const st = getJobStatusMeta(ch.status);
              const isSelected = ch.id === activeChapter?.id;
              return (
                <div
                  key={ch.id}
                  className={`rounded-lg border p-4 space-y-3 transition-colors ${
                    isSelected
                      ? 'border-[#16E2A8] bg-[#121A20]'
                      : 'border-[#202937] bg-[#10141A]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedChapterId(ch.id)}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <p className="text-sm font-semibold text-[#EDF1F7]">{ch.title}</p>
                      <p className="text-xs text-[#8C99AD] font-mono tabular-nums mt-0.5">
                        {ch.wordCount.toLocaleString('pt-BR')} palavras · ~{ch.estimatedMinutes} min ·{' '}
                        <span className={st.colorClass}>{st.label}</span>
                      </p>
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleRenderChapter(ch)}
                      className="h-9 px-3 rounded-md bg-[#16E2A8] text-[#07130F] text-xs font-semibold hover:bg-[#2FF0B8] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Renderizar
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-1.5 rounded-full bg-[#1B2330] overflow-hidden">
                      <div
                        className="h-full bg-[#16E2A8]"
                        style={{ width: `${ch.progress}%` }}
                      />
                    </div>
                    <span className="font-mono text-xs tabular-nums text-[#8C99AD]">
                      {ch.progress}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {activeChapter && (
            <div className="rounded-lg border border-[#202937] bg-[#10141A] p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-medium text-[#B8C2D1]">
                <BookOpen className="w-4 h-4 text-[#16E2A8]" />
                Texto do capítulo selecionado: {activeChapter.title}
              </div>
              <textarea
                rows={4}
                value={activeChapter.textExcerpt}
                aria-label="Texto do capítulo selecionado"
                onChange={(e) => handleUpdateChapterText(e.target.value)}
                className="w-full p-3 rounded border border-[#253142] bg-[#0C0F14] text-sm text-[#EDF1F7]"
              />
            </div>
          )}
        </section>

        {/* Pronunciation Dictionary */}
        <section className="lg:col-span-5 rounded-lg border border-[#202937] bg-[#10141A] p-5 space-y-4 self-start">
          <div>
            <h2 className="text-base font-semibold text-[#EDF1F7]">Dicionário de pronúncia</h2>
            <p className="text-xs text-[#8C99AD] mt-1">
              Garanta leitura consistente de siglas, nomes próprios e termos técnicos em todos os capítulos.
            </p>
          </div>

          <form onSubmit={handleAddPronunciation} className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={newTerm}
                onChange={(e) => setNewTerm(e.target.value)}
                placeholder="Termo (ex.: LUFS)"
                aria-label="Termo original"
                className="h-9 px-3 rounded border border-[#253142] bg-[#0C0F14] text-xs text-[#EDF1F7]"
              />
              <input
                type="text"
                value={newPhonetic}
                onChange={(e) => setNewPhonetic(e.target.value)}
                placeholder="Fonética (ex.: lúfs)"
                aria-label="Pronúncia fonética"
                className="h-9 px-3 rounded border border-[#253142] bg-[#0C0F14] text-xs text-[#EDF1F7]"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="Observação opcional"
                aria-label="Observação da pronúncia"
                className="flex-1 h-9 px-3 rounded border border-[#253142] bg-[#0C0F14] text-xs text-[#EDF1F7]"
              />
              <button
                type="submit"
                className="h-9 px-3.5 rounded bg-[#151D27] border border-[#253142] hover:border-[#16E2A8] text-xs font-medium text-[#16E2A8] cursor-pointer whitespace-nowrap"
              >
                Adicionar
              </button>
            </div>
          </form>

          <ul className="divide-y divide-[#1A222E] pt-2">
            {dictionary.map((entry) => (
              <li key={entry.id} className="py-2.5 flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-[#EDF1F7]">
                    {entry.term}{' '}
                    <span className="font-mono text-xs text-[#16E2A8]">→ {entry.phonetic}</span>
                  </p>
                  <p className="text-xs text-[#8C99AD] mt-0.5">{entry.notes}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setDictionary((prev) => prev.filter((item) => item.id !== entry.id))
                  }
                  aria-label={`Remover termo ${entry.term}`}
                  className="text-[#6E7C91] hover:text-[#E55353] p-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
};
