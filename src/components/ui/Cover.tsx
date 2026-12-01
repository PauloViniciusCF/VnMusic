import { useEffect, useState } from 'react';
import { Music2 } from 'lucide-react';
import type { Track } from '../../types';
import { getCoverUrl } from '../../lib/covers';
import { coverFallback, toneClass } from '../../lib/theme';

interface CoverProps {
  track?: Track | null;
  className?: string;
  iconClassName?: string;
  rounded?: string;
}

export function Cover({
  track,
  className = 'h-10 w-10',
  iconClassName = 'h-1/3 w-1/3',
  rounded = 'rounded-md',
}: CoverProps) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setUrl(null);
    if (!track) return undefined;

    const remoteUrl = track.coverUrl ?? null;
    if (!track.hasCover && !remoteUrl) return undefined;

    void getCoverUrl(track.id).then((localUrl) => {
      if (!active) return;
      setUrl(localUrl ?? remoteUrl);
    });

    return () => {
      active = false;
    };
  }, [track?.id, track?.hasCover, track?.coverUrl]);

  const fallback = track ? coverFallback(track.id) : 'from-blue-700/70 to-cyan-500/40';

  return (
    <div
      className={`relative shrink-0 overflow-hidden bg-gradient-to-br ${fallback} ${rounded} ${className}`}
      role="img"
      aria-label={track ? `Capa de ${track.title}` : 'Sem capa'}
    >
      {url ? (
        <img
          src={url}
          alt=""
          loading="lazy"
          draggable={false}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center">
          <Music2 className={`${iconClassName} text-white/55`} strokeWidth={1.6} />
        </div>
      )}
    </div>
  );
}

interface PlaylistCoverProps {
  tracks: Track[];
  tone: number;
  className?: string;
  iconClassName?: string;
  rounded?: string;
}

export function PlaylistCover({
  tracks,
  tone,
  className = 'h-full w-full',
  iconClassName = 'h-1/4 w-1/4',
  rounded = 'rounded-md',
}: PlaylistCoverProps) {
  const withCovers = tracks.filter((track) => track.hasCover);

  if (withCovers.length === 0) {
    return (
      <div
        className={`relative flex shrink-0 items-center justify-center overflow-hidden bg-gradient-to-br ${toneClass(
          tone
        )} ${rounded} ${className}`}
        role="img"
        aria-label="Capa da playlist"
      >
        <div className="absolute inset-0 bg-black/10" />
        <Music2 className={`relative ${iconClassName} text-white/80`} strokeWidth={1.5} />
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/25 to-transparent" />
      </div>
    );
  }

  if (withCovers.length < 4) {
    return (
      <div className={`relative overflow-hidden ${rounded} ${className}`}>
        <Cover track={withCovers[0]} className="h-full w-full" rounded="" iconClassName="h-1/4 w-1/4" />
        <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${toneClass(tone)} opacity-25`} />
      </div>
    );
  }

  return (
    <div
      className={`grid shrink-0 grid-cols-2 grid-rows-2 overflow-hidden ${rounded} ${className}`}
      role="img"
      aria-label="Capa da playlist"
    >
      {withCovers.slice(0, 4).map((track) => (
        <Cover
          key={track.id}
          track={track}
          className="h-full w-full"
          rounded=""
          iconClassName="h-1/3 w-1/3"
        />
      ))}
    </div>
  );
}
