import React from 'react';
import { X } from 'lucide-react';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone?: 'info' | 'success' | 'warning' | 'error';
}

interface ToastStackProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export const ToastStack: React.FC<ToastStackProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Notificações do estúdio"
      className="fixed bottom-20 right-5 z-40 flex flex-col gap-2 w-[min(360px,calc(100vw-2.5rem))]"
    >
      {toasts.map((toast) => {
        const borderTone =
          toast.tone === 'error'
            ? 'border-[#7F2A31]'
            : toast.tone === 'warning'
            ? 'border-[#6E4F1A]'
            : toast.tone === 'success'
            ? 'border-[#16E2A8]/50'
            : 'border-[#253142]';

        return (
          <div
            key={toast.id}
            role="status"
            className={`rounded-lg border ${borderTone} bg-[#10141A] px-4 py-3 shadow-xl shadow-black/50 flex items-start justify-between gap-3`}
          >
            <div className="min-w-0">
              <p className="text-sm font-medium text-[#EDF1F7]">{toast.title}</p>
              {toast.description && (
                <p className="text-xs text-[#8C99AD] mt-1 leading-relaxed">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Fechar notificação"
              className="text-[#8C99AD] hover:text-[#EDF1F7] p-1 rounded cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
