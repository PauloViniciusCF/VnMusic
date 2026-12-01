import { useState } from 'react';
import { Clock3, Library, ListMusic, Music2, Plus, Upload } from 'lucide-react';
import type { View } from '../../types';
import { useLibrary } from '../../context/LibraryProvider';
import { formatLongDuration, trackCountLabel } from '../../lib/format';
import { PlaylistCard } from '../playlist/PlaylistCard';
import { TrackList } from '../tracks/TrackList';

interface LibraryViewProps {
  onNavigate: (view: View) => void;
  onOpenImport: () => void;
  onCreatePlaylist: () => void;
}

export function LibraryView({ onNavigate, onOpenImport, onCreatePlaylist }: LibraryViewProps) {
  const { tracks, playlists } = useLibrary();
  const [tab, setTab] = useState<'tracks' | 'playlists'>('tracks');
  const totalDuration = tracks.reduce((sum, track) => sum + (track.duration || 0), 0);
  const allIds = tracks.map((track) => track.id);

  return (
    <div className="animate-fade-in">
      <header className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-gradient-to-br from-surface-850 via-surface-900 to-surface-900 p-5 sm:p-7">
        <div className="pointer-events-none absolute -right-10 -top-20 h-52 w-52 rounded-full bg-blue-500/10 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-blue-300/80">
              A tua coleção
            </p>
            <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Biblioteca
            </h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
              <span>{trackCountLabel(tracks.length)}</span>
              <span className="flex items-center gap-1">
                <Clock3 className="h-3 w-3" />
                {formatLongDuration(totalDuration)}
              </span>
              <span>
                {playlists.length} {playlists.length === 1 ? 'playlist' : 'playlists'}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onOpenImport} className="btn btn-primary text-xs">
              <Upload className="h-4 w-4" />
              Importar músicas
            </button>
            <button type="button" onClick={onCreatePlaylist} className="btn btn-ghost text-xs">
              <Plus className="h-4 w-4" />
              Nova playlist
            </button>
          </div>
        </div>

        <div className="relative mt-5 flex gap-1.5">
          <button
            type="button"
            onClick={() => setTab('tracks')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === 'tracks'
                ? 'bg-blue-500/15 text-blue-300'
                : 'text-slate-400 hover:bg-white/[0.06] hover:text-white'
            }`}
          >
            <Library className="h-3.5 w-3.5" />
            Músicas
          </button>
          <button
            type="button"
            onClick={() => setTab('playlists')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === 'playlists'
                ? 'bg-blue-500/15 text-blue-300'
                : 'text-slate-400 hover:bg-white/[0.06] hover:text-white'
            }`}
          >
            <ListMusic className="h-3.5 w-3.5" />
            Playlists
          </button>
        </div>
      </header>

      {tab === 'tracks' ? (
        <section className="mt-6">
          {tracks.length ? (
            <TrackList tracks={tracks} contextIds={allIds} />
          ) : (
            <div className="flex flex-col items-center rounded-2xl border border-dashed border-white/10 px-6 py-16 text-center">
              <div className="grid h-20 w-20 place-items-center rounded-2xl bg-blue-500/10">
                <Music2 className="h-9 w-9 text-blue-400/70" />
              </div>
              <h2 className="mt-4 text-lg font-semibold text-white">Ainda não há músicas</h2>
              <p className="mt-2 max-w-sm text-sm text-slate-400">
                Importa ficheiros de áudio do teu computador. As capas, títulos e artistas
                embutidos são lidos automaticamente.
              </p>
              <button type="button" onClick={onOpenImport} className="btn btn-primary mt-5">
                <Upload className="h-4 w-4" />
                Importar músicas
              </button>
            </div>
          )}
        </section>
      ) : (
        <section className="mt-6">
          {playlists.length ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
              <button
                type="button"
                onClick={onCreatePlaylist}
                className="group flex min-h-[180px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-white/10 p-3 text-slate-500 transition hover:border-blue-400/30 hover:bg-blue-500/[0.04] hover:text-blue-300"
              >
                <span className="grid h-11 w-11 place-items-center rounded-full bg-white/[0.05] transition group-hover:bg-blue-500/15">
                  <Plus className="h-5 w-5" />
                </span>
                <span className="text-sm font-semibold">Criar playlist</span>
                <span className="text-[11px] text-slate-500">Organiza a tua música</span>
              </button>
              {playlists.map((playlist) => (
                <PlaylistCard
                  key={playlist.id}
                  playlist={playlist}
                  onOpen={(selected) => onNavigate({ type: 'playlist', id: selected.id })}
                />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center rounded-2xl border border-dashed border-white/10 px-6 py-16 text-center">
              <div className="grid h-20 w-20 place-items-center rounded-2xl bg-blue-500/10">
                <ListMusic className="h-9 w-9 text-blue-400/70" />
              </div>
              <h2 className="mt-4 text-lg font-semibold text-white">Sem playlists</h2>
              <p className="mt-2 max-w-sm text-sm text-slate-400">
                Cria uma playlist para agrupar as músicas que mais gostas de ouvir.
              </p>
              <button type="button" onClick={onCreatePlaylist} className="btn btn-primary mt-5">
                <Plus className="h-4 w-4" />
                Criar playlist
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
