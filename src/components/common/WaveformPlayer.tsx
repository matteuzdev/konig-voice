import React, { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { formatTimecode } from '../../../shared/studioLogic';

interface WaveformPlayerProps {
  peaks: number[];
  durationSec: number;
  label: string;
  subtitle?: string;
  compact?: boolean;
  onPlayNotice?: () => void;
}

const DEFAULT_PEAKS = [
  0.22, 0.48, 0.72, 0.56, 0.84, 0.61, 0.36, 0.77, 0.91, 0.53, 0.31, 0.64,
  0.82, 0.45, 0.29, 0.68, 0.79, 0.42, 0.35, 0.62, 0.71, 0.38, 0.27, 0.51,
  0.74, 0.59, 0.34, 0.66, 0.85, 0.49, 0.28, 0.44,
];

export const WaveformPlayer: React.FC<WaveformPlayerProps> = ({
  peaks,
  durationSec,
  label,
  subtitle,
  compact = false,
  onPlayNotice,
}) => {
  const bars = peaks.length > 0 ? peaks : DEFAULT_PEAKS;
  const safeDuration = durationSec > 0 ? durationSec : 8;
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0); // 0..1

  useEffect(() => {
    if (!isPlaying) return;
    const stepMs = 80;
    const delta = stepMs / (safeDuration * 1000);
    const id = window.setInterval(() => {
      setProgress((prev) => {
        if (prev + delta >= 1) {
          setIsPlaying(false);
          return 0;
        }
        return prev + delta;
      });
    }, stepMs);
    return () => window.clearInterval(id);
  }, [isPlaying, safeDuration]);

  const togglePlay = () => {
    if (!isPlaying && onPlayNotice) {
      onPlayNotice();
    }
    setIsPlaying((prev) => !prev);
  };

  const handleScrub = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setProgress(ratio);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setProgress((p) => Math.min(1, p + 0.05));
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setProgress((p) => Math.max(0, p - 0.05));
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      togglePlay();
    }
  };

  const currentSec = progress * safeDuration;

  return (
    <div
      className={`rounded-lg ${
        compact
          ? 'bg-[#0B0E13] p-3 border border-[#1B2330]'
          : 'border border-[#202937] bg-[#10141A] p-4'
      }`}
    >
      <div className="flex items-center justify-between gap-3 mb-2.5">
        <div className="min-w-0">
          <p className="text-sm font-medium text-[#EDF1F7] truncate">{label}</p>
          {subtitle && (
            <p className="text-xs text-[#8C99AD] truncate mt-0.5">{subtitle}</p>
          )}
        </div>
        <div className="font-mono text-xs tabular-nums text-[#8C99AD] shrink-0">
          <span className="text-[#EDF1F7]">{formatTimecode(currentSec)}</span>
          <span className="mx-1">/</span>
          <span>{formatTimecode(safeDuration)}</span>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={togglePlay}
          aria-label={isPlaying ? `Pausar prévia de ${label}` : `Reproduzir prévia de ${label}`}
          className="h-10 w-10 shrink-0 rounded-md bg-[#16E2A8] text-[#07130F] hover:bg-[#2FF0B8] transition-colors flex items-center justify-center cursor-pointer"
        >
          {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
        </button>

        <div
          role="slider"
          tabIndex={0}
          aria-label={`Linha do tempo de áudio: ${label}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
          onClick={handleScrub}
          onKeyDown={handleKeyDown}
          className={`flex-1 flex items-center gap-[3px] cursor-pointer select-none px-1 ${
            compact ? 'h-10' : 'h-12'
          }`}
        >
          {bars.map((peak, index) => {
            const barRatio = index / bars.length;
            const active = barRatio <= progress;
            const clamped = Math.max(0.14, Math.min(1, peak));
            return (
              <span
                key={index}
                style={{ height: `${Math.round(clamped * 100)}%` }}
                className={`flex-1 rounded-sm transition-colors duration-150 ${
                  active ? 'bg-[#16E2A8]' : 'bg-[#253142] hover:bg-[#35455C]'
                }`}
              />
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            setIsPlaying(false);
            setProgress(0);
          }}
          aria-label={`Reiniciar prévia de ${label}`}
          className="h-10 w-10 shrink-0 rounded-md border border-[#202937] text-[#8C99AD] hover:text-[#EDF1F7] hover:border-[#324055] transition-colors flex items-center justify-center cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
