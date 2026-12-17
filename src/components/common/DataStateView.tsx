import React from 'react';
import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react';

export type ViewDisplayState = 'populated' | 'loading' | 'empty' | 'error';

interface DataStateViewProps {
  state: ViewDisplayState;
  emptyTitle: string;
  emptyDescription: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  errorMessage?: string;
  onRetry?: () => void;
  skeletonRows?: number;
  children: React.ReactNode;
}

export const DataStateView: React.FC<DataStateViewProps> = ({
  state,
  emptyTitle,
  emptyDescription,
  emptyActionLabel,
  onEmptyAction,
  errorMessage,
  onRetry,
  skeletonRows = 4,
  children,
}) => {
  if (state === 'loading') {
    return (
      <div className="space-y-3" aria-busy="true" aria-label="Carregando registros">
        {Array.from({ length: skeletonRows }).map((_, i) => (
          <div
            key={i}
            className="h-16 rounded-lg border border-[#202937] bg-[#10141A] p-4 flex items-center justify-between gap-4"
          >
            <div className="space-y-2 flex-1">
              <div className="h-3.5 w-48 rounded bg-[#1B2330]" />
              <div className="h-2.5 w-72 max-w-full rounded bg-[#151C27]" />
            </div>
            <div className="h-7 w-24 rounded bg-[#1B2330] shrink-0" />
          </div>
        ))}
      </div>
    );
  }

  if (state === 'error') {
    return (
      <div
        role="alert"
        className="rounded-lg border border-[#5B2329] bg-[#170F12] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-[#E55353] shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-semibold text-[#EDF1F7]">
              Não foi possível carregar os dados
            </h3>
            <p className="text-sm text-[#B8C2D1] mt-1">
              {errorMessage ||
                'Ocorreu uma falha temporária ao consultar a API do estúdio. Tente novamente.'}
            </p>
          </div>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md border border-[#324055] bg-[#10141A] text-sm font-medium text-[#EDF1F7] hover:border-[#16E2A8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Tentar novamente
          </button>
        )}
      </div>
    );
  }

  if (state === 'empty') {
    return (
      <div className="rounded-lg border border-[#202937] bg-[#10141A] p-10 text-center flex flex-col items-center">
        <Inbox className="w-7 h-7 text-[#6E7C91] mb-3" />
        <h3 className="text-base font-semibold text-[#EDF1F7]">{emptyTitle}</h3>
        <p className="text-sm text-[#8C99AD] mt-1.5 max-w-md">{emptyDescription}</p>
        {emptyActionLabel && onEmptyAction && (
          <button
            type="button"
            onClick={onEmptyAction}
            className="mt-5 px-4 py-2 rounded-md bg-[#16E2A8] text-[#07130F] text-sm font-semibold hover:bg-[#2FF0B8] transition-colors whitespace-nowrap cursor-pointer"
          >
            {emptyActionLabel}
          </button>
        )}
      </div>
    );
  }

  return <>{children}</>;
};

interface StateInspectorControlProps {
  value: ViewDisplayState;
  onChange: (next: ViewDisplayState) => void;
}

export const StateInspectorControl: React.FC<StateInspectorControlProps> = ({
  value,
  onChange,
}) => {
  const options: Array<{ id: ViewDisplayState; label: string }> = [
    { id: 'populated', label: 'Dados' },
    { id: 'loading', label: 'Carregando' },
    { id: 'empty', label: 'Vazio' },
    { id: 'error', label: 'Erro' },
  ];

  return (
    <div
      className="inline-flex items-center gap-1 p-1 rounded-md border border-[#202937] bg-[#10141A]"
      role="group"
      aria-label="Visualizar estados da tela"
    >
      {options.map((opt) => (
        <button
          key={opt.id}
          type="button"
          onClick={() => onChange(opt.id)}
          className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            value === opt.id
              ? 'bg-[#1A2330] text-[#16E2A8]'
              : 'text-[#8C99AD] hover:text-[#EDF1F7]'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
};
