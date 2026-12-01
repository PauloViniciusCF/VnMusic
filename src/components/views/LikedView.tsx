import { Heart, Music2, Play, Shuffle } from 'lucide-react';
import type { View } from '../../types';
import { useLibrary } from '../../context/LibraryProvider';
import { usePlayer } from '../../context/PlayerProvider';
import { formatLongDuration, trackCountLabel } from '../../lib/format';
import { TrackList } from '../tracks/TrackList';

interface LikedViewProps {
  onNavigate: (view: View) => void;
}

export function LikedView({ onNavigate }: LikedViewProps) {
  const { liked, resolveTracks } = useLibrary();
  const { playCollection } = usePlayer();
  const tracks = resolveTracks(liked);
  const trackIds = tracks.map((track) => track.id);
  const totalDuration = tracks.reduce((sum, track) => sum + (track.duration || 0), 0);

  return (
    <div className="animate-fade-in">
      <section className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-gradient-to-br from-blue-700/45 via-blue-900/25 to-surface-900 p-5 sm:p-7">
        <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-cyan-400/15 blur-3xl" />
        <div className="relative flex flex-col items-center gap-5 text-center sm:flex-row sm:items-end sm:text-left">
          <div className="grid h-40 w-40 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-blue-500 via-blue-600 to-cyan-400 shadow-2xl sm:h-48 sm:w-48">
            <Heart className="h-16 w-16 text-white sm:h-20 sm:w-20" fill="currentColor" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-blue-200/80">
              Coleção
            </p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Músicas curtidas
            </h1>
            <p className="mt-2 text-xs text-slate-300">
              {trackCountLabel(tracks.length)} · {formatLongDuration(totalDuration)}
            </p>
          </div>
        </div>

        <div className="relative mt-5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => playCollection(trackIds)}
            disabled={!tracks.length}
            className="btn btn-primary"
          >
            <Play className="h-4 w-4" fill="currentColor" />
            Reproduzir
          </button>
          <button
            type="button"
            onClick={() => playCollection(trackIds, { shuffle: true })}
            disabled={!tracks.length}
            className="btn btn-ghost"
          >
            <Shuffle className="h-4 w-4" />
            Aleatório
          </button>
        </div>
      </section>

      <section className="mt-6">
        <TrackList
          tracks={tracks}
          contextIds={trackIds}
          emptyState={
            <div className="flex flex-col items-center rounded-2xl border border-dashed border-white/10 px-6 py-16 text-center">
              <div className="grid h-16 w-16 place-items-center rounded-2xl bg-blue-500/10">
                <Music2 className="h-7 w-7 text-blue-400/70" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-white">
                Ainda não curtiste nenhuma música
              </h2>
              <p className="mt-1.5 max-w-sm text-sm text-slate-400">
                Toca no coração junto a uma música para a guardares aqui.
              </p>
              <button
                type="button"
                onClick={() => onNavigate({ type: 'library' })}
                className="btn btn-primary mt-5"
              >
                Explorar biblioteca
              </button>
            </div>
          }
        />
      </section>
    </div>
  );
}
