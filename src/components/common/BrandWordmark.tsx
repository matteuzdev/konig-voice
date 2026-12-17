import React from 'react';

interface BrandWordmarkProps {
  size?: 'sm' | 'md' | 'lg';
  showSignature?: boolean;
  className?: string;
}

/**
 * KONIG Voice — Bravo Labs
 * Wordmark estritamente tipográfico.
 * Regra de identidade: nenhum ícone de marca, símbolo, monograma ou ornamento gráfico.
 */
export const BrandWordmark: React.FC<BrandWordmarkProps> = ({
  size = 'md',
  showSignature = true,
  className = '',
}) => {
  const titleSize =
    size === 'lg'
      ? 'text-2xl sm:text-3xl'
      : size === 'sm'
      ? 'text-base'
      : 'text-lg';

  const sigSize = size === 'lg' ? 'text-xs' : 'text-[11px]';

  return (
    <div className={`inline-flex flex-col leading-none select-none ${className}`}>
      <span
        className={`font-display font-bold tracking-tight text-[#EDF1F7] whitespace-nowrap ${titleSize}`}
      >
        KONIG{' '}
        <span className="font-medium text-[#16E2A8]">Voice</span>
      </span>
      {showSignature && (
        <span
          className={`mt-1 font-sans font-medium tracking-[0.04em] text-[#8C99AD] whitespace-nowrap ${sigSize}`}
        >
          Bravo Labs
        </span>
      )}
    </div>
  );
};
