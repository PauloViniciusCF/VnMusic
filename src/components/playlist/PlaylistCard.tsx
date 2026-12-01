import { ListMusic, Play } from 'lucide-react';
import type { MouseEvent } from 'react';
import type { Playlist, Track } from '../../types';
import { useLibrary } from '../../context/LibraryProvider';
import { usePlayer } from '../../context/PlayerProvider';
import { PlaylistCover } from '../ui/Cover';

interface PlaylistCardProps {
  playlist: Playlist;
  onOpen: (playlist: Playlist) => void;
}

export function PlaylistCard({ playlist, onOpen }: PlaylistCardProps) {
  const { resolveTracks } = useLibrary();
  const { playCollection } = usePlayer();
  const tracks: Track[] = resolveTracks(playlist.trackIds);

  const handlePlay = (event: MouseEvent) => {
    event.stopPropagation();
    if (tracks.length) playCollection(tracks.map((track) => track.id));
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onOpen(playlist)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpen(playlist);
        }
      }}
      className="group relative cursor-pointer rounded-xl border border-transparent p-3 text-left transition duration-300 hover:-translate-y-0.5 hover:border-white/[0.06] hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60"
    >
      <div className="relative">
        <PlaylistCover
          tracks={tracks}
          tone={playlist.tone}
          className="aspect-square w-full"
          rounded="rounded-lg"
          iconClassName="h-10 w-10"
        />
        <span className="absolute inset-0 rounded-lg bg-black/20 opacity-0 transition group-hover:opacity-100" />
        <button
          type="button"
          onClick={handlePlay}
          disabled={!tracks.length}
          className="absolute bottom-2 right-2 grid h-10 w-10 translate-y-2 place-items-center rounded-full bg-blue-500 text-white opacity-0 shadow-glow-sm transition duration-200 hover:bg-blue-400 group-hover:translate-y-0 group-hover:opacity-100 disabled:hidden"
          aria-label={`Reproduzir ${playlist.name}`}
        >
          <Play className="ml-0.5 h-4 w-4" fill="currentColor" />
        </button>
      </div>
      <p className="mt-3 truncate text-sm font-semibold text-white">{playlist.name}</p>
      <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-slate-500">
        <ListMusic className="h-3 w-3" />
        {tracks.length === 0
          ? 'Playlist vazia'
          : `${tracks.length} ${tracks.length === 1 ? 'música' : 'músicas'}`}
      </p>
    </div>
  );
}
