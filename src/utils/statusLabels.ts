import type { JobPriority, JobStatus, ProjectStatus } from '../../shared/types';

export function getJobStatusMeta(status: JobStatus): { label: string; colorClass: string } {
  switch (status) {
    case 'done':
      return { label: 'Concluído', colorClass: 'text-[#16E2A8]' };
    case 'processing':
      return { label: 'Processando', colorClass: 'text-[#38BDF8]' };
    case 'queued':
      return { label: 'Na fila', colorClass: 'text-[#B8C2D1]' };
    case 'awaiting_integration':
      return { label: 'Aguardando integração', colorClass: 'text-[#E5A93C]' };
    case 'failed':
      return { label: 'Falhou', colorClass: 'text-[#E55353]' };
    case 'canceled':
      return { label: 'Cancelado', colorClass: 'text-[#8C99AD]' };
  }
}

export function getProjectStatusMeta(status: ProjectStatus): { label: string; colorClass: string } {
  switch (status) {
    case 'concluido':
      return { label: 'Concluído', colorClass: 'text-[#16E2A8]' };
    case 'em_producao':
      return { label: 'Em produção', colorClass: 'text-[#38BDF8]' };
    case 'em_fila':
      return { label: 'Em fila', colorClass: 'text-[#B8C2D1]' };
    case 'aguardando_integracao':
      return { label: 'Aguardando integração', colorClass: 'text-[#E5A93C]' };
    case 'rascunho':
      return { label: 'Rascunho', colorClass: 'text-[#8C99AD]' };
  }
}

export function getPriorityLabel(priority: JobPriority): string {
  if (priority === 'alta') return 'Alta';
  if (priority === 'baixa') return 'Baixa';
  return 'Normal';
}

export function formatDateTimePt(iso: string): string {
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
