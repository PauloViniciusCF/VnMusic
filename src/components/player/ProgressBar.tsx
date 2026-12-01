import { usePlayer } from '../../context/PlayerProvider';
import { formatTime } from '../../lib/format';
import { Slider } from '../ui/Slider';

interface ProgressBarProps {
  className?: string;
  compact?: boolean;
}

export function ProgressBar({ className = '', compact = false }: ProgressBarProps) {
  const { currentTime, duration, seek, currentTrack } = usePlayer();
  const disabled = !currentTrack || duration <= 0;

  return (
    <div className={`flex w-full items-center gap-2 ${className}`}>
      <span
        className={`w-9 shrink-0 text-right tabular-nums text-slate-400 ${
          compact ? 'text-[10px]' : 'text-[11px]'
        }`}
      >
        {formatTime(currentTime)}
      </span>
      <Slider
        value={currentTime}
        max={duration || 1}
        step={0.1}
        onChange={seek}
        ariaLabel="Posição da reprodução"
        disabled={disabled}
        className="flex-1"
      />
      <span
        className={`w-9 shrink-0 tabular-nums text-slate-400 ${
          compact ? 'text-[10px]' : 'text-[11px]'
        }`}
      >
        {formatTime(duration)}
      </span>
    </div>
  );
}
