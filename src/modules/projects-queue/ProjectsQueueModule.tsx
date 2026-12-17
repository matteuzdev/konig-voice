import React, { useState } from 'react';
import { Columns3, List, Pause, RotateCcw, XCircle } from 'lucide-react';
import type { JobStatus, StudioJob, StudioProject } from '../../../shared/types';
import type { JobAction } from '../../../shared/studioLogic';
import { apiClient } from '../../services/apiClient';
import {
  DataStateView,
  StateInspectorControl,
  type ViewDisplayState,
} from '../../components/common/DataStateView';
import {
  formatDateTimePt,
  getJobStatusMeta,
  getPriorityLabel,
  getProjectStatusMeta,
} from '../../utils/statusLabels';

interface ProjectsQueueModuleProps {
  projects: StudioProject[];
  jobs: StudioJob[];
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onDataChanged: () => void;
  onNotify: (title: string, description?: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

export const ProjectsQueueModule: React.FC<ProjectsQueueModuleProps> = ({
  projects,
  jobs,
  loading,
  error,
  onRefresh,
  onDataChanged,
  onNotify,
}) => {
  const [viewMode, setViewMode] = useState<'list' | 'board'>('list');
  const [statusFilter, setStatusFilter] = useState<JobStatus | 'todos'>('todos');
  const [busyJobId, setBusyJobId] = useState<string | null>(null);
  const [inspectState, setInspectState] = useState<ViewDisplayState>('populated');

  const filteredJobs =
    statusFilter === 'todos' ? jobs : jobs.filter((j) => j.status === statusFilter);

  const handleJobAction = async (job: StudioJob, action: JobAction) => {
    setBusyJobId(job.id);
    try {
      const res = await apiClient.actOnJob(job.id, action);
      onDataChanged();
      onNotify(
        action === 'cancel'
          ? 'Job cancelado'
          : action === 'pause'
          ? 'Job pausado'
          : 'Job reenfileirado',
        res.job.statusMessage,
        action === 'cancel' ? 'info' : 'success'
      );
    } catch (err) {
      onNotify(
        'Ação indisponível',
        err instanceof Error ? err.message : 'Não foi possível alterar o status do job.',
        'warning'
      );
    } finally {
      setBusyJobId(null);
    }
  };

  const effectiveState: ViewDisplayState =
    inspectState !== 'populated'
      ? inspectState
      : loading && jobs.length === 0
      ? 'loading'
      : error
      ? 'error'
      : filteredJobs.length === 0 && projects.length === 0
      ? 'empty'
      : 'populated';

  const boardColumns: Array<{ key: StudioProject['status']; label: string }> = [
    { key: 'rascunho', label: 'Rascunho' },
    { key: 'aguardando_integracao', label: 'Aguardando integração' },
    { key: 'em_producao', label: 'Em produção' },
    { key: 'concluido', label: 'Concluído' },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#8C99AD]">Cloudflare Queues · Máquina de Estados e Projetos</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#EDF1F7] mt-1">Projetos e fila</h1>
          <p className="text-sm text-[#8C99AD] mt-1.5 max-w-2xl">
            Gerencie projetos em lista ou quadro e controle jobs em fila com pausa, repetição e cancelamento com estorno automático no ledger.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <StateInspectorControl value={inspectState} onChange={setInspectState} />
          <div className="inline-flex items-center p-1 rounded-md border border-[#202937] bg-[#10141A]">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-pressed={viewMode === 'list'}
              className={`h-8 px-2.5 rounded text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'list' ? 'bg-[#1A2330] text-[#16E2A8]' : 'text-[#8C99AD]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              Lista
            </button>
            <button
              type="button"
              onClick={() => setViewMode('board')}
              aria-pressed={viewMode === 'board'}
              className={`h-8 px-2.5 rounded text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'board' ? 'bg-[#1A2330] text-[#16E2A8]' : 'text-[#8C99AD]'
              }`}
            >
              <Columns3 className="w-3.5 h-3.5" />
              Quadro
            </button>
          </div>
        </div>
      </div>

      <DataStateView
        state={effectiveState}
        emptyTitle="Nenhum projeto ou job na fila"
        emptyDescription="Envie uma solicitação a partir de Clone, Design, Dublagem, Histórias, Audiobook ou Ferramentas."
        errorMessage={error || undefined}
        onRetry={onRefresh}
      >
        {/* Queue Jobs Section */}
        <section aria-labelledby="queue-jobs-heading" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="queue-jobs-heading" className="text-lg font-semibold text-[#EDF1F7]">
              Fila de jobs ({filteredJobs.length})
            </h2>
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-md border border-[#202937] bg-[#10141A]">
              {(
                [
                  ['todos', 'Todos'],
                  ['awaiting_integration', 'Aguardando integração'],
                  ['queued', 'Na fila'],
                  ['done', 'Concluídos'],
                  ['failed', 'Falhas'],
                  ['canceled', 'Cancelados'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer whitespace-nowrap ${
                    statusFilter === key
                      ? 'bg-[#1A2330] text-[#16E2A8]'
                      : 'text-[#8C99AD] hover:text-[#EDF1F7]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-[#202937] bg-[#10141A] overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[820px]">
              <thead>
                <tr className="border-b border-[#202937] text-xs font-medium text-[#8C99AD]">
                  <th className="py-3 px-4">Job</th>
                  <th className="py-3 px-4">Prioridade</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Progresso</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A222E] text-sm">
                {filteredJobs.map((job) => {
                  const st = getJobStatusMeta(job.status);
                  const isBusy = busyJobId === job.id;
                  return (
                    <tr key={job.id} className="hover:bg-[#131922] transition-colors">
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-[#EDF1F7]">{job.title}</p>
                        <p className="text-xs text-[#8C99AD] mt-0.5">{job.statusMessage}</p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#B8C2D1] whitespace-nowrap">
                        {getPriorityLabel(job.priority)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`text-xs font-medium ${st.colorClass}`}>{st.label}</span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-2 justify-end">
                          <div className="w-20 h-1.5 rounded-full bg-[#1B2330] overflow-hidden">
                            <div
                              className="h-full bg-[#16E2A8]"
                              style={{ width: `${job.progress}%` }}
                            />
                          </div>
                          <span className="font-mono text-xs tabular-nums text-[#EDF1F7] w-9 text-right">
                            {job.progress}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy || (job.status !== 'queued' && job.status !== 'processing')}
                            onClick={() => handleJobAction(job, 'pause')}
                            aria-label={`Pausar ${job.title}`}
                            className="h-8 px-2.5 rounded border border-[#253142] text-xs text-[#B8C2D1] hover:text-[#EDF1F7] hover:border-[#16E2A8] disabled:opacity-35 inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                          >
                            <Pause className="w-3.5 h-3.5" />
                            Pausar
                          </button>
                          <button
                            type="button"
                            disabled={isBusy || job.status === 'done'}
                            onClick={() => handleJobAction(job, 'retry')}
                            aria-label={`Repetir ${job.title}`}
                            className="h-8 px-2.5 rounded border border-[#253142] text-xs text-[#B8C2D1] hover:text-[#EDF1F7] hover:border-[#16E2A8] disabled:opacity-35 inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Repetir
                          </button>
                          <button
                            type="button"
                            disabled={isBusy || job.status === 'done' || job.status === 'canceled'}
                            onClick={() => handleJobAction(job, 'cancel')}
                            aria-label={`Cancelar ${job.title}`}
                            className="h-8 px-2.5 rounded border border-[#4E2328] text-xs text-[#E55353] hover:bg-[#241215] disabled:opacity-35 inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Cancelar
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Projects List or Kanban Board */}
        <section aria-labelledby="projects-section-heading" className="space-y-4">
          <h2 id="projects-section-heading" className="text-lg font-semibold text-[#EDF1F7]">
            Projetos do workspace ({projects.length})
          </h2>

          {viewMode === 'list' ? (
            <div className="divide-y divide-[#202937] rounded-lg border border-[#202937] bg-[#10141A]">
              {projects.map((proj) => {
                const st = getProjectStatusMeta(proj.status);
                return (
                  <div
                    key={proj.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#EDF1F7]">{proj.title}</p>
                      <p className="text-xs text-[#8C99AD] mt-0.5">{proj.description}</p>
                    </div>
                    <div className="flex items-center gap-4 text-xs shrink-0">
                      <span className={`font-medium ${st.colorClass}`}>{st.label}</span>
                      <span className="text-[#8C99AD]">Prioridade {getPriorityLabel(proj.priority)}</span>
                      <span className="font-mono tabular-nums text-[#6E7C91]">
                        {formatDateTimePt(proj.updatedAt)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              {boardColumns.map((col) => {
                const items = projects.filter((p) => p.status === col.key);
                return (
                  <div
                    key={col.key}
                    className="rounded-lg border border-[#202937] bg-[#0D1117] p-3.5 space-y-3"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-[#B8C2D1] pb-2 border-b border-[#1D2532]">
                      <span>{col.label}</span>
                      <span className="font-mono tabular-nums text-[#6E7C91]">{items.length}</span>
                    </div>
                    {items.length === 0 ? (
                      <p className="text-xs text-[#6E7C91] py-4 text-center">Nenhum projeto</p>
                    ) : (
                      <div className="space-y-2.5">
                        {items.map((p) => (
                          <div
                            key={p.id}
                            className="rounded-md border border-[#202937] bg-[#10141A] p-3 space-y-1.5"
                          >
                            <p className="text-sm font-medium text-[#EDF1F7]">{p.title}</p>
                            <p className="text-xs text-[#8C99AD]">{p.description}</p>
                            <p className="text-[11px] font-mono text-[#6E7C91] pt-1">
                              Prioridade {getPriorityLabel(p.priority)} · {formatDateTimePt(p.updatedAt)}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </DataStateView>
    </div>
  );
};
