import React, { useMemo, useState } from 'react';
import { Heart, Info, Search, X } from 'lucide-react';
import { filterVoices } from '../../../shared/studioLogic';
import type { ModuleId, VoiceFilterState, VoiceProfile } from '../../../shared/types';
import { apiClient } from '../../services/apiClient';
import { WaveformPlayer } from '../../components/common/WaveformPlayer';
import {
  DataStateView,
  StateInspectorControl,
  type ViewDisplayState,
} from '../../components/common/DataStateView';

interface VoiceGalleryModuleProps {
  voices: VoiceProfile[];
  globalSearch: string;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onVoicesUpdated: () => void;
  onNavigate: (module: ModuleId) => void;
  onNotify: (title: string, description?: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

export const VoiceGalleryModule: React.FC<VoiceGalleryModuleProps> = ({
  voices,
  globalSearch,
  loading,
  error,
  onRefresh,
  onVoicesUpdated,
  onNavigate,
  onNotify,
}) => {
  const [filters, setFilters] = useState<VoiceFilterState>({
    search: '',
    language: 'todos',
    gender: 'todos',
    ageGroup: 'todos',
    useCase: 'todos',
    licenseType: 'todos',
    onlyFavorites: false,
  });
  const [selectedVoice, setSelectedVoice] = useState<VoiceProfile | null>(null);
  const [inspectState, setInspectState] = useState<ViewDisplayState>('populated');

  const combinedFilters: VoiceFilterState = {
    ...filters,
    search: filters.search || globalSearch,
  };

  const filteredVoices = useMemo(
    () => filterVoices(voices, combinedFilters),
    [voices, combinedFilters.search, combinedFilters.language, combinedFilters.gender, combinedFilters.ageGroup, combinedFilters.useCase, combinedFilters.licenseType, combinedFilters.onlyFavorites]
  );

  const uniqueUseCases = useMemo(
    () => Array.from(new Set(voices.map((v) => v.useCase))),
    [voices]
  );

  const handleToggleFavorite = async (voice: VoiceProfile) => {
    try {
      await apiClient.toggleVoiceFavorite(voice.id);
      onVoicesUpdated();
      if (selectedVoice?.id === voice.id) {
        setSelectedVoice({ ...voice, isFavorite: !voice.isFavorite });
      }
      onNotify(
        voice.isFavorite ? 'Removida dos favoritos' : 'Adicionada aos favoritos',
        voice.name,
        'info'
      );
    } catch (err) {
      onNotify('Erro ao atualizar favorito', err instanceof Error ? err.message : 'Falha na API.', 'error');
    }
  };

  const resetFilters = () =>
    setFilters({
      search: '',
      language: 'todos',
      gender: 'todos',
      ageGroup: 'todos',
      useCase: 'todos',
      licenseType: 'todos',
      onlyFavorites: false,
    });

  const effectiveState: ViewDisplayState =
    inspectState !== 'populated'
      ? inspectState
      : loading && voices.length === 0
      ? 'loading'
      : error
      ? 'error'
      : filteredVoices.length === 0
      ? 'empty'
      : 'populated';

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#8C99AD]">Catálogo Licenciado · Perfis Demo e Criados</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#EDF1F7] mt-1">Galeria de vozes</h1>
          <p className="text-sm text-[#8C99AD] mt-1.5 max-w-2xl">
            Filtre vozes por idioma, gênero, faixa etária, uso e escopo de licença, favorite perfis frequentes e inspecione parâmetros acústicos.
          </p>
        </div>

        <StateInspectorControl value={inspectState} onChange={setInspectState} />
      </div>

      {/* Filters bar */}
      <section
        aria-label="Filtros da galeria de vozes"
        className="rounded-lg border border-[#202937] bg-[#10141A] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
      >
        <div className="relative sm:col-span-2 lg:col-span-2">
          <Search className="w-4 h-4 text-[#6E7C91] absolute left-3 top-3 pointer-events-none" />
          <input
            type="search"
            value={filters.search}
            onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
            placeholder="Filtrar por nome, sotaque ou descrição..."
            aria-label="Filtrar vozes por texto"
            className="w-full h-10 pl-9 pr-3 rounded-md border border-[#253142] bg-[#0C0F14] text-sm text-[#EDF1F7] placeholder:text-[#6E7C91]"
          />
        </div>

        <select
          aria-label="Filtrar por idioma"
          value={filters.language}
          onChange={(e) => setFilters((f) => ({ ...f, language: e.target.value }))}
          className="h-10 px-3 rounded-md border border-[#253142] bg-[#0C0F14] text-xs text-[#EDF1F7]"
        >
          <option value="todos">Idioma: Todos</option>
          <option value="pt-BR">pt-BR</option>
          <option value="es-LA">es-LA</option>
          <option value="en-US">en-US</option>
        </select>

        <select
          aria-label="Filtrar por gênero"
          value={filters.gender}
          onChange={(e) => setFilters((f) => ({ ...f, gender: e.target.value }))}
          className="h-10 px-3 rounded-md border border-[#253142] bg-[#0C0F14] text-xs text-[#EDF1F7]"
        >
          <option value="todos">Gênero: Todos</option>
          <option value="feminina">Feminina</option>
          <option value="masculina">Masculina</option>
          <option value="neutra">Neutra</option>
        </select>

        <select
          aria-label="Filtrar por idade"
          value={filters.ageGroup}
          onChange={(e) => setFilters((f) => ({ ...f, ageGroup: e.target.value }))}
          className="h-10 px-3 rounded-md border border-[#253142] bg-[#0C0F14] text-xs text-[#EDF1F7]"
        >
          <option value="todos">Idade: Todas</option>
          <option value="jovem">Jovem</option>
          <option value="adulta">Adulta</option>
          <option value="madura">Madura</option>
        </select>

        <select
          aria-label="Filtrar por licença"
          value={filters.licenseType}
          onChange={(e) => setFilters((f) => ({ ...f, licenseType: e.target.value }))}
          className="h-10 px-3 rounded-md border border-[#253142] bg-[#0C0F14] text-xs text-[#EDF1F7]"
        >
          <option value="todos">Licença: Todas</option>
          <option value="comercial">Comercial</option>
          <option value="pessoal">Pessoal</option>
        </select>

        <div className="sm:col-span-2 lg:col-span-6 flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#1D2532]">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filtrar por uso"
              value={filters.useCase}
              onChange={(e) => setFilters((f) => ({ ...f, useCase: e.target.value }))}
              className="h-9 px-3 rounded-md border border-[#253142] bg-[#0C0F14] text-xs text-[#EDF1F7]"
            >
              <option value="todos">Uso: Todos</option>
              {uniqueUseCases.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>

            <button
              type="button"
              aria-pressed={filters.onlyFavorites}
              onClick={() => setFilters((f) => ({ ...f, onlyFavorites: !f.onlyFavorites }))}
              className={`h-9 px-3 rounded-md border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                filters.onlyFavorites
                  ? 'border-[#16E2A8] bg-[#13221D] text-[#16E2A8]'
                  : 'border-[#253142] bg-[#0C0F14] text-[#B8C2D1] hover:text-[#EDF1F7]'
              }`}
            >
              <Heart className="w-3.5 h-3.5" />
              Somente favoritos
            </button>
          </div>

          <span className="text-xs text-[#8C99AD] font-mono tabular-nums">
            {filteredVoices.length} de {voices.length} vozes exibidas
          </span>
        </div>
      </section>

      <DataStateView
        state={effectiveState}
        emptyTitle="Nenhuma voz corresponde aos filtros"
        emptyDescription="Ajuste os critérios de idioma, gênero, licença ou limpe a busca para visualizar todo o catálogo."
        emptyActionLabel="Limpar filtros"
        onEmptyAction={resetFilters}
        errorMessage={error || undefined}
        onRetry={onRefresh}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredVoices.map((voice) => (
            <article
              key={voice.id}
              className="rounded-lg border border-[#202937] bg-[#10141A] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold text-[#EDF1F7] truncate">
                      {voice.name}
                    </h2>
                    <p className="text-xs text-[#8C99AD] mt-0.5">
                      {voice.language} · {voice.accent} · {voice.useCase}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleFavorite(voice)}
                    aria-label={
                      voice.isFavorite
                        ? `Remover ${voice.name} dos favoritos`
                        : `Favoritar ${voice.name}`
                    }
                    aria-pressed={voice.isFavorite}
                    className={`h-9 w-9 rounded-md border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                      voice.isFavorite
                        ? 'border-[#16E2A8]/60 bg-[#13221D] text-[#16E2A8]'
                        : 'border-[#253142] text-[#8C99AD] hover:text-[#EDF1F7]'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${voice.isFavorite ? 'fill-current' : ''}`} />
                  </button>
                </div>

                <p className="text-sm text-[#B8C2D1] leading-relaxed">{voice.description}</p>

                <p className="text-xs text-[#8C99AD]">
                  Gênero {voice.gender} · Faixa {voice.ageGroup} ·{' '}
                  <span className="text-[#16E2A8]">Licença {voice.licenseType}</span>
                </p>
              </div>

              <div className="space-y-3">
                <WaveformPlayer
                  peaks={voice.waveform}
                  durationSec={voice.sampleDurationSec}
                  label="Amostra de referência"
                  compact
                  onPlayNotice={() =>
                    onNotify(
                      `Prévia visual · ${voice.name}`,
                      'Áudio sintetizado real será entregue pelo adaptador Chatterbox (MIT) após integração GPU.',
                      'info'
                    )
                  }
                />

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setSelectedVoice(voice)}
                    className="h-9 px-3 rounded-md border border-[#253142] text-xs font-medium text-[#EDF1F7] hover:border-[#16E2A8] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Info className="w-3.5 h-3.5 text-[#16E2A8]" />
                    Detalhes da voz
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('voice-design');
                      onNotify(`Perfil selecionado: ${voice.name}`, 'Aberto no estúdio para síntese e ajustes.', 'info');
                    }}
                    className="h-9 px-3 rounded-md text-xs font-semibold text-[#16E2A8] hover:text-[#2FF0B8] cursor-pointer whitespace-nowrap"
                  >
                    Usar no estúdio
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </DataStateView>

      {/* Voice Details Modal */}
      {selectedVoice && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
          role="dialog"
          aria-modal="true"
          aria-labelledby="voice-modal-title"
          onClick={() => setSelectedVoice(null)}
        >
          <div
            className="w-full max-w-lg rounded-lg border border-[#253142] bg-[#10141A] p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-[#16E2A8] font-medium">
                  Origem: {selectedVoice.origin} · Licença {selectedVoice.licenseType}
                </p>
                <h2 id="voice-modal-title" className="text-xl font-bold text-[#EDF1F7] mt-1">
                  {selectedVoice.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedVoice(null)}
                aria-label="Fechar detalhes da voz"
                className="h-9 w-9 rounded-md border border-[#253142] text-[#8C99AD] hover:text-[#EDF1F7] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-[#B8C2D1] leading-relaxed">{selectedVoice.description}</p>

            <dl className="grid grid-cols-2 gap-3 text-xs border-y border-[#202937] py-4">
              <div>
                <dt className="text-[#8C99AD]">Idioma / Sotaque</dt>
                <dd className="text-[#EDF1F7] font-medium mt-0.5">
                  {selectedVoice.language} · {selectedVoice.accent}
                </dd>
              </div>
              <div>
                <dt className="text-[#8C99AD]">Perfil vocal</dt>
                <dd className="text-[#EDF1F7] font-medium mt-0.5">
                  {selectedVoice.gender} · {selectedVoice.ageGroup} ({selectedVoice.parameters.age} anos)
                </dd>
              </div>
              <div>
                <dt className="text-[#8C99AD]">Tom / Velocidade</dt>
                <dd className="text-[#EDF1F7] font-mono tabular-nums mt-0.5">
                  {selectedVoice.parameters.pitch} st · {selectedVoice.parameters.pace.toFixed(2)}x
                </dd>
              </div>
              <div>
                <dt className="text-[#8C99AD]">Motor vinculado</dt>
                <dd className="text-[#EDF1F7] font-mono mt-0.5">{selectedVoice.engineId}</dd>
              </div>
            </dl>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setSelectedVoice(null)}
                className="h-10 px-4 rounded-md border border-[#253142] text-sm font-medium text-[#B8C2D1] hover:text-[#EDF1F7] cursor-pointer"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={() => {
                  const name = selectedVoice.name;
                  setSelectedVoice(null);
                  onNavigate('audiobook');
                  onNotify('Voz pronta para uso', `${name} selecionada para o estúdio.`, 'success');
                }}
                className="h-10 px-4 rounded-md bg-[#16E2A8] text-[#07130F] text-sm font-semibold hover:bg-[#2FF0B8] cursor-pointer"
              >
                Usar em Audiobook
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
