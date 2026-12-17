import React, { useState } from 'react';
import { ArrowRight, RefreshCw } from 'lucide-react';
import type { DashboardSummary, ModuleId } from '../../../shared/types';
import { calculateCreditUsagePct } from '../../../shared/studioLogic';
import { STUDIO_MODULES } from '../../components/layout/StudioLayout';
import {
  DataStateView,
  StateInspectorControl,
  type ViewDisplayState,
} from '../../components/common/DataStateView';
import { formatDateTimePt, getJobStatusMeta } from '../../utils/statusLabels';

interface DashboardModuleProps {
  summary: DashboardSummary | null;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onNavigate: (module: ModuleId) => void;
}

export const DashboardModule: React.FC<DashboardModuleProps> = ({
  summary,
  loading,
  error,
  onRefresh,
  onNavigate,
}) => {
  const [inspectState, setInspectState] = useState<ViewDisplayState>('populated');

  const effectiveState: ViewDisplayState =
    inspectState !== 'populated'
      ? inspectState
      : loading && !summary
      ? 'loading'
      : error
      ? 'error'
      : !summary
      ? 'empty'
      : 'populated';

  const usagePct = summary ? calculateCreditUsagePct(summary.credits) : 0;
  const shortcutModules = STUDIO_MODULES.filter(
    (m) => m.id !== 'dashboard' && m.id !== 'access-gate'
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#8C99AD]">Estúdio de Voz · Bravo Labs</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#EDF1F7] mt-1">
            Painel operacional do estúdio
          </h1>
          <p className="text-sm text-[#8C99AD] mt-1.5 max-w-2xl">
            Acompanhe créditos, fila de renderização em Cloudflare Queues e acesse diretamente cada estação de produção vocal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <StateInspectorControl value={inspectState} onChange={setInspectState} />
          <button
            type="button"
            onClick={onRefresh}
            className="h-9 px-3.5 rounded-md border border-[#202937] bg-[#10141A] text-xs font-medium text-[#EDF1F7] hover:border-[#16E2A8] transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Atualizar
          </button>
        </div>
      </div>

      {/* Honest integration banner when external GPU Chatterbox is not configured */}
      {summary && !summary.chatterboxConfigured && (
        <div className="rounded-lg border border-[#4E3B18] bg-[#16130D] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-sm text-[#E8D5B0]">
            <span className="font-semibold text-[#F5C563]">Motor Chatterbox (MIT) aguardando integração:</span>{' '}
            o adaptador HTTP no Worker está pronto, mas <code className="font-mono text-xs text-[#EDF1F7]">CHATTERBOX_API_URL</code> não foi configurado neste ambiente. Jobs enviados entram na fila com status transparente, sem simular síntese real.
          </div>
          <button
            type="button"
            onClick={() => onNavigate('engines-licenses')}
            className="px-3.5 py-2 rounded-md border border-[#6E4F1A] text-xs font-semibold text-[#F5C563] hover:bg-[#241C0F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Ver motores e licenças
          </button>
        </div>
      )}

      <DataStateView
        state={effectiveState}
        emptyTitle="Nenhum dado operacional carregado"
        emptyDescription="Crie um projeto, salve uma voz ou enfileire um job para iniciar a movimentação do workspace."
        emptyActionLabel="Abrir Design de voz"
        onEmptyAction={() => onNavigate('voice-design')}
        errorMessage={error || undefined}
        onRetry={onRefresh}
        skeletonRows={4}
      >
        {summary && (
          <>
            {/* 4-column KPI strip */}
            <section
              aria-label="Resumo operacional"
              className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
            >
              <div className="rounded-lg border border-[#202937] bg-[#10141A] p-5">
                <p className="text-xs font-medium text-[#8C99AD]">Créditos disponíveis</p>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#EDF1F7]">
                  {summary.credits.balance.toLocaleString('pt-BR')}
                </p>
                <div className="mt-3 h-1.5 w-full rounded-full bg-[#1B2330] overflow-hidden">
                  <div
                    className="h-full bg-[#16E2A8]"
                    style={{ width: `${Math.max(4, 100 - usagePct)}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-[#8C99AD] font-mono tabular-nums">
                  {summary.credits.reserved.toLocaleString('pt-BR')} reservados · teto{' '}
                  {summary.credits.monthlyLimit.toLocaleString('pt-BR')}
                </p>
              </div>

              <div className="rounded-lg border border-[#202937] bg-[#10141A] p-5">
                <p className="text-xs font-medium text-[#8C99AD]">Fila de renderização</p>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#EDF1F7]">
                  {summary.queueCounts.queued + summary.queueCounts.processing}
                </p>
                <p className="mt-3 text-xs text-[#8C99AD]">
                  <span className="text-[#E5A93C] font-medium tabular-nums">
                    {summary.queueCounts.awaitingIntegration}
                  </span>{' '}
                  aguardando integração ·{' '}
                  <span className="text-[#16E2A8] font-medium tabular-nums">
                    {summary.queueCounts.done}
                  </span>{' '}
                  concluídos
                </p>
              </div>

              <div className="rounded-lg border border-[#202937] bg-[#10141A] p-5">
                <p className="text-xs font-medium text-[#8C99AD]">Perfis na galeria</p>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#EDF1F7]">
                  {summary.voicesCount}
                </p>
                <p className="mt-3 text-xs text-[#8C99AD]">
                  Vozes licenciadas, clones autorizados e designs salvos
                </p>
              </div>

              <div className="rounded-lg border border-[#202937] bg-[#10141A] p-5">
                <p className="text-xs font-medium text-[#8C99AD]">Projetos ativos</p>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#EDF1F7]">
                  {summary.projectsCount}
                </p>
                <p className="mt-3 text-xs text-[#8C99AD]">
                  {summary.runtimeMode === 'cloudflare_edge'
                    ? 'Cloudflare D1 + R2 + Queues'
                    : 'Preview em memória (contratos Cloudflare)'}
                </p>
              </div>
            </section>

            {/* Shortcuts to every studio module */}
            <section aria-labelledby="shortcuts-heading" className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <h2 id="shortcuts-heading" className="text-lg font-semibold text-[#EDF1F7]">
                  Atalhos do estúdio
                </h2>
                <span className="text-xs text-[#8C99AD]">
                  {shortcutModules.length} estações integradas
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
                {shortcutModules.map((mod) => {
                  const Icon = mod.icon;
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => onNavigate(mod.id)}
                      className="group rounded-lg border border-[#202937] bg-[#10141A] hover:border-[#16E2A8]/60 hover:bg-[#131922] p-4 text-left transition-colors flex flex-col justify-between gap-3 cursor-pointer"
                    >
                      <div className="flex items-center justify-between">
                        <Icon className="w-4 h-4 text-[#16E2A8]" />
                        <ArrowRight className="w-3.5 h-3.5 text-[#6E7C91] group-hover:text-[#16E2A8] transition-colors" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-[#EDF1F7]">{mod.label}</p>
                        <p className="text-xs text-[#8C99AD] mt-0.5">{mod.shortDesc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Recent jobs table */}
            <section aria-labelledby="recent-jobs-heading" className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <h2 id="recent-jobs-heading" className="text-lg font-semibold text-[#EDF1F7]">
                  Jobs recentes na fila
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('projects-queue')}
                  className="text-xs font-medium text-[#16E2A8] hover:text-[#2FF0B8] cursor-pointer whitespace-nowrap"
                >
                  Abrir fila completa
                </button>
              </div>

              <div className="rounded-lg border border-[#202937] bg-[#10141A] overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[680px]">
                  <thead>
                    <tr className="border-b border-[#202937] text-xs font-medium text-[#8C99AD]">
                      <th className="py-3 px-4">Job</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Progresso</th>
                      <th className="py-3 px-4 text-right">Créditos</th>
                      <th className="py-3 px-4 text-right">Atualizado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1A222E] text-sm">
                    {summary.recentJobs.map((job) => {
                      const st = getJobStatusMeta(job.status);
                      return (
                        <tr key={job.id} className="hover:bg-[#131922] transition-colors">
                          <td className="py-3 px-4">
                            <p className="font-medium text-[#EDF1F7]">{job.title}</p>
                            <p className="text-xs text-[#8C99AD] mt-0.5">{job.statusMessage}</p>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className={`text-xs font-medium ${st.colorClass}`}>
                              {st.label}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[#EDF1F7]">
                            {job.progress}%
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[#B8C2D1]">
                            {job.creditsReserved > 0 ? `${job.creditsReserved} res.` : '—'}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[#8C99AD]">
                            {formatDateTimePt(job.updatedAt)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </DataStateView>
    </div>
  );
};
