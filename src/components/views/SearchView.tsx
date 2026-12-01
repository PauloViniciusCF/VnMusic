import { Music2, Search, Upload } from 'lucide-react';
import type { View } from '../../types';
import { useLibrary } from '../../context/LibraryProvider';
import { PlaylistCard } from '../playlist/PlaylistCard';
import { TrackList } from '../tracks/TrackList';

interface SearchViewProps {
  query: string;
  onQueryChange: (value: string) => void;
  onNavigate: (view: View) => void;
  onOpenImport: () => void;
}

function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function SearchView({ query, onQueryChange, onNavigate, onOpenImport }: SearchViewProps) {
  const { tracks, playlists } = useLibrary();
  const normalized = normalize(query.trim());

  const matchedTracks = normalized
    ? tracks.filter((track) =>
        normalize(`${track.title} ${track.artist} ${track.album}`).includes(normalized)
      )
    : [];
  const matchedPlaylists = normalized
    ? playlists.filter((playlist) =>
        normalize(`${playlist.name} ${playlist.description}`).includes(normalized)
      )
    : playlists;
  const noResults = normalized && !matchedTracks.length && !matchedPlaylists.length;

  return (
    <div className="animate-fade-in">
      <div className="mx-auto max-w-xl">
        <label htmlFor="search-page" className="sr-only">
          Procurar
        </label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />
          <input
            id="search-page"
            type="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="O que queres ouvir?"
            className="input rounded-full py-3 pl-12 text-sm shadow-panel"
          />
        </div>
      </div>

      {!tracks.length ? (
        <div className="mt-10 flex flex-col items-center rounded-2xl border border-dashed border-white/10 px-6 py-16 text-center">
          <div className="grid h-20 w-20 place-items-center rounded-2xl bg-blue-500/10">
            <Music2 className="h-9 w-9 text-blue-400/70" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-white">A tua biblioteca está vazia</h2>
          <p className="mt-2 max-w-sm text-sm text-slate-400">
            Importa os teus ficheiros de áudio para poderes procurar por músicas, artistas e
            playlists.
          </p>
          <button type="button" onClick={onOpenImport} className="btn btn-primary mt-5">
            <Upload className="h-4 w-4" />
            Importar músicas
          </button>
        </div>
      ) : normalized ? (
        <div className="mt-7">
          <p className="text-xs text-slate-500">
            Resultados para <span className="font-semibold text-slate-300">“{query.trim()}”</span> ·{' '}
            {matchedTracks.length} {matchedTracks.length === 1 ? 'música' : 'músicas'} ·{' '}
            {matchedPlaylists.length} {matchedPlaylists.length === 1 ? 'playlist' : 'playlists'}
          </p>

          {noResults ? (
            <div className="mt-10 flex flex-col items-center rounded-2xl border border-dashed border-white/10 px-6 py-14 text-center">
              <Search className="mb-3 h-8 w-8 text-slate-600" />
              <h2 className="text-lg font-semibold text-white">Sem resultados</h2>
              <p className="mt-2 max-w-sm text-sm text-slate-400">
                Tenta procurar por outro título, artista, álbum ou nome de playlist.
              </p>
            </div>
          ) : null}

          {matchedTracks.length ? (
            <section className="mt-6">
              <h2 className="mb-2 text-lg font-bold text-white">Músicas</h2>
              <TrackList
                tracks={matchedTracks}
                contextIds={matchedTracks.map((track) => track.id)}
              />
            </section>
          ) : null}

          {matchedPlaylists.length ? (
            <section className="mt-8">
              <h2 className="mb-2 text-lg font-bold text-white">Playlists</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
                {matchedPlaylists.map((playlist) => (
                  <PlaylistCard
                    key={playlist.id}
                    playlist={playlist}
                    onOpen={(selected) => onNavigate({ type: 'playlist', id: selected.id })}
                  />
                ))}
              </div>
            </section>
          ) : null}
        </div>
      ) : (
        <div className="mt-8 space-y-9">
          {playlists.length ? (
            <section>
              <h2 className="mb-3 text-lg font-bold text-white">As tuas playlists</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
                {playlists.map((playlist) => (
                  <PlaylistCard
                    key={playlist.id}
                    playlist={playlist}
                    onOpen={(selected) => onNavigate({ type: 'playlist', id: selected.id })}
                  />
                ))}
              </div>
            </section>
          ) : null}

          <section>
            <h2 className="mb-3 text-lg font-bold text-white">Na tua biblioteca</h2>
            <TrackList
              tracks={tracks.slice(0, 8)}
              contextIds={tracks.map((track) => track.id)}
            />
          </section>
        </div>
      )}
    </div>
  );
}
