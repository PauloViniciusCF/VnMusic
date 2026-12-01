import { Music2 } from 'lucide-react';

interface BrandProps {
  compact?: boolean;
}

export function Brand({ compact = false }: BrandProps) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-blue-500 via-blue-600 to-cyan-400 shadow-glow-sm">
        <Music2 className="h-5 w-5 text-white" strokeWidth={2.2} />
      </span>
      {!compact ? (
        <span className="text-lg font-bold tracking-tight text-white">
          Vn<span className="text-blue-400">Music</span>
        </span>
      ) : null}
    </span>
  );
}
