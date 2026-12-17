import React from 'react';

interface WhatsAppFabProps {
  onPlaceholderClick: () => void;
}

/**
 * KONIG Voice — Bravo Labs
 * Botão flutuante circular de WhatsApp somente com ícone.
 * Sem número inventado: configure `VITE_WHATSAPP_URL` no ambiente (Cloudflare Pages).
 * TODO(config): Definir VITE_WHATSAPP_URL="https://wa.me/55XXXXXXXXXXX" nas variáveis do Pages.
 */
export const WhatsAppFab: React.FC<WhatsAppFabProps> = ({ onPlaceholderClick }) => {
  const configuredHref = (import.meta.env.VITE_WHATSAPP_URL as string | undefined)?.trim() || '';
  const hasRealUrl = configuredHref.startsWith('https://wa.me/') || configuredHref.startsWith('https://api.whatsapp.com/');

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!hasRealUrl) {
      e.preventDefault();
      onPlaceholderClick();
    }
  };

  return (
    <a
      href={hasRealUrl ? configuredHref : '#contato-whatsapp'}
      target={hasRealUrl ? '_blank' : undefined}
      rel={hasRealUrl ? 'noopener noreferrer' : undefined}
      onClick={handleClick}
      aria-label="Atendimento via WhatsApp da Bravo Labs"
      title="Atendimento via WhatsApp (link configurável)"
      className="fixed bottom-5 right-5 z-30 h-12 w-12 rounded-full bg-[#16E2A8] text-[#07130F] border border-[#2FF0B8]/50 shadow-lg shadow-black/40 hover:bg-[#2FF0B8] hover:scale-105 transition-transform flex items-center justify-center"
    >
      <svg
        viewBox="0 0 24 24"
        width="22"
        height="22"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.49 0 .14 5.34.14 11.92c0 2.1.55 4.15 1.59 5.96L0 24l6.29-1.65a11.87 11.87 0 0 0 5.77 1.47h.01c6.57 0 11.92-5.35 11.92-11.92 0-3.18-1.24-6.17-3.47-8.42ZM12.07 21.8h-.01a9.88 9.88 0 0 1-5.04-1.38l-.36-.21-3.73.98 1-3.64-.24-.37a9.86 9.86 0 0 1-1.52-5.26c0-5.46 4.44-9.9 9.91-9.9 2.64 0 5.13 1.03 7 2.9a9.82 9.82 0 0 1 2.9 7c0 5.46-4.45 9.88-9.91 9.88Zm5.43-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.08-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.08c.15.2 2.1 3.21 5.08 4.5.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.42.25-.7.25-1.29.17-1.42-.07-.12-.27-.2-.57-.35Z" />
      </svg>
    </a>
  );
};
