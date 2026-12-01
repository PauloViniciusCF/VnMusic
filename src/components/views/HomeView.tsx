import type { ReactNode } from 'react';
import {
  ArrowRight,
  Clock3,
  Heart,
  ListMusic,
  Music2,
  Play,
  Plus,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Upload,
  WifiOff,
} from 'lucide-react';
import type { Playlist, Track, View } from '../../types';
import { useLibrary } from '../../context/LibraryProvider';
import { usePlayer } from '../../context/PlayerProvider';
import { formatLongDuration, greeting, trackCountLabel } from '../../lib/format';
import { PlaylistCover } from '../ui/Cover';
import { Cover } from '../ui/Cover';
import { TrackList } from '../tracks/TrackList';

interface HomeViewProps {
  onNavigate: (view: View) => void;
  onOpenImport: () => void;
}

function SectionTitle({
  children,
  action,
}: {
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <h2 className="text-lg font-bold tracking-tight text-white sm:text-xl">{children}</h2>
      {action}
    </div>
  );
}

function RecentTrackCard({ track, allIds }: { track: Track; allIds: string[] }) {
  const { playTrack, currentTrack, isPlaying } = usePlayer();
  const active = currentTrack?.id === track.id;

  return (
    <button
      type="button"
      onClick={() => playTrack(track.id, allIds)}
      className={`group relative rounded-xl border border-transparent p-2.5 text-left transition duration-300 hover:-translate-y-0.5 hover:border-white/[0.06] hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60 ${
        active ? 'bg-blue-500/[0.06]' : ''
      }`}
    >
      <div className="relative">
        <Cover
          track={track}
          className="aspect-square w-full"
          rounded="rounded-lg"
          iconClassName="h-10 w-10"
        />
        <span className="absolute bottom-2 right-2 grid h-9 w-9 translate-y-2 place-items-center rounded-full bg-blue-500 text-white opacity-0 shadow-glow-sm transition group-hover:translate-y-0 group-hover:opacity-100">
          <Play className="ml-0.5 h-4 w-4" fill="currentColor" />
        </span>
        {active && isPlaying ? (
          <span className="absolute left-2 top-2 rounded-full bg-blue-500/90 px-2 py-0.5 text-[10px] font-semibold text-white">
            A tocar
          </span>
        ) : null}
      </div>
      <p className={`mt-3 truncate text-sm font-semibold ${active ? 'text-blue-400' : 'text-white'}`}>
        {track.title}
      </p>
      <p className="mt-0.5 truncate text-xs text-slate-500">{track.artist}</p>
    </button>
  );
}

export function HomeView({ onNavigate, onOpenImport }: HomeViewProps) {
  const { tracks, playlists, liked, resolveTracks } = useLibrary();
  const { playCollection } = usePlayer();

  const allIds = tracks.map((track) => track.id);
  const totalDuration = tracks.reduce((sum, track) => sum + (track.duration || 0), 0);
  const likedTracks = resolveTracks(liked);
  const likedIds = likedTracks.map((track) => track.id);
  const recentPlaylists = playlists.slice(0, 4);

  if (!tracks.length) {
    return (
      <div className="mx-auto max-w-5xl animate-fade-in">
        <section className="relative overflow-hidden rounded-2xl border border-blue-400/15 bg-gradient-to-br from-blue-700/30 via-surface-850 to-surface-900 p-6 sm:p-10">
          <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-blue-500/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-cyan-500/10 blur-3xl" />
          <div className="relative">
            <span className="chip border-blue-400/25 bg-blue-500/10 text-blue-300">
              <Sparkles className="h-3 w-3" />
              O teu espaço musical
            </span>
            <h1 className="mt-4 max-w-xl text-balance text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
              A tua música. No teu dispositivo.
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-400 sm:text-base">
              Importa os teus ficheiros de áudio — com capas e metadados embutidos — organiza
              playlists e ouve offline. Sem contas, sem nuvem, sem distrações.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <button type="button" onClick={onOpenImport} className="btn btn-primary">
                <Upload className="h-4 w-4" />
                Importar músicas
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ type: 'settings' })}
                className="btn btn-ghost"
              >
                <WifiOff className="h-4 w-4" />
                Saber mais sobre offline
              </button>
            </div>
            <p className="mt-4 text-[11px] text-slate-500">
              Suporta MP3 e FLAC com metadados embutidos (ID3 / Vorbis). Os restantes formatos
              dependem do navegador.
            </p>
          </div>
        </section>

        <section className="mt-4 grid gap-3 sm:grid-cols-3">
          {[
            {
              icon: Upload,
              title: 'Importação em massa',
              text: 'Seleciona vários ficheiros de uma vez. As capas e os títulos são lidos automaticamente.',
            },
            {
              icon: ListMusic,
              title: 'Playlists à tua medida',
              text: 'Cria, renomeia e organiza coleções. As tuas músicas ficam sempre à mão.',
            },
            {
              icon: ShieldCheck,
              title: 'Privado por natureza',
              text: 'Tudo fica no teu navegador (IndexedDB). Nada é enviado para servidores.',
            },
          ].map((feature) => (
            <div
              key={feature.title}
              className="rounded-xl border border-white/[0.06] bg-surface-900/60 p-4 transition hover:border-blue-400/20 hover:bg-surface-850/70"
            >
              <div className="grid h-9 w-9 place-items-center rounded-lg bg-blue-500/10 text-blue-400">
                <feature.icon className="h-4 w-4" />
              </div>
              <h3 className="mt-3 text-sm font-semibold text-white">{feature.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">{feature.text}</p>
            </div>
          ))}
        </section>
      </div>
    );
  }

  return (
    <div className="animate-fade-in space-y-8">
      <section className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-gradient-to-br from-blue-700/35 via-surface-850 to-surface-900 p-5 sm:p-7">
        <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-blue-500/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 right-1/3 h-56 w-56 rounded-full bg-cyan-400/10 blur-3xl" />
        <div className="relative">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-blue-300/80">
            {greeting()}
          </p>
          <h1 className="mt-1.5 text-balance text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            A tua música, à tua maneira.
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            {trackCountLabel(tracks.length)} · {formatLongDuration(totalDuration)} ·{' '}
            {playlists.length} {playlists.length === 1 ? 'playlist' : 'playlists'} ·{' '}
            {liked.length} {liked.length === 1 ? 'curtida' : 'curtidas'}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => playCollection(allIds)}
              className="btn btn-primary"
            >
              <Play className="h-4 w-4" fill="currentColor" />
              Reproduzir tudo
            </button>
            <button
              type="button"
              onClick={() => playCollection(allIds, { shuffle: true })}
              className="btn btn-ghost"
            >
              <Shuffle className="h-4 w-4" />
              Aleatório
            </button>
            <button type="button" onClick={onOpenImport} className="btn btn-outline">
              <Upload className="h-4 w-4" />
              Importar
            </button>
          </div>
        </div>
      </section>

      {(playlists.length > 0 || likedTracks.length > 0) && (
        <section>
          <SectionTitle>Acesso rápido</SectionTitle>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {likedTracks.length > 0 ? (
              <div
                role="button"
                tabIndex={0}
                onClick={() => onNavigate({ type: 'liked' })}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onNavigate({ type: 'liked' });
                  }
                }}
                className="group flex cursor-pointer items-center gap-3 overflow-hidden rounded-lg bg-white/[0.05] transition hover:bg-white/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60"
              >
                <span className="grid h-16 w-16 shrink-0 place-items-center bg-gradient-to-br from-blue-600 via-blue-500 to-cyan-400">
                  <Heart className="h-6 w-6 text-white" fill="currentColor" />
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-white">
                  Músicas curtidas
                </span>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    playCollection(likedIds);
                  }}
                  className="mr-3 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blue-500 text-white opacity-0 shadow-glow-sm transition hover:bg-blue-400 group-hover:opacity-100"
                  aria-label="Reproduzir músicas curtidas"
                >
                  <Play className="ml-0.5 h-4 w-4" fill="currentColor" />
                </button>
              </div>
            ) : null}

            {recentPlaylists.map((playlist: Playlist) => {
              const playlistTracks = resolveTracks(playlist.trackIds);
              return (
                <div
                  key={playlist.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onNavigate({ type: 'playlist', id: playlist.id })}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onNavigate({ type: 'playlist', id: playlist.id });
                    }
                  }}
                  className="group flex cursor-pointer items-center gap-3 overflow-hidden rounded-lg bg-white/[0.05] transition hover:bg-white/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60"
                >
                  <PlaylistCover
                    tracks={playlistTracks}
                    tone={playlist.tone}
                    className="h-16 w-16 shrink-0"
                    rounded=""
                    iconClassName="h-5 w-5"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-white">
                      {playlist.name}
                    </span>
                    <span className="block text-[11px] text-slate-500">
                      {playlistTracks.length}{' '}
                      {playlistTracks.length === 1 ? 'música' : 'músicas'}
                    </span>
                  </span>
                  {playlistTracks.length ? (
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        playCollection(playlistTracks.map((track) => track.id));
                      }}
                      className="mr-3 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blue-500 text-white opacity-0 shadow-glow-sm transition hover:bg-blue-400 group-hover:opacity-100"
                      aria-label={`Reproduzir ${playlist.name}`}
                    >
                      <Play className="ml-0.5 h-4 w-4" fill="currentColor" />
                    </button>
                  ) : null}
                </div>
              );
            })}

            <button
              type="button"
              onClick={onOpenImport}
              className="flex min-h-16 items-center gap-3 rounded-lg border border-dashed border-white/10 px-3 text-left transition hover:border-blue-400/30 hover:bg-blue-500/[0.04]"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-white/[0.04] text-blue-400">
                <Plus className="h-5 w-5" />
              </span>
              <span>
                <span className="block text-sm font-semibold text-slate-200">Adicionar músicas</span>
                <span className="block text-[11px] text-slate-500">Importar ficheiros locais</span>
              </span>
            </button>
          </div>
        </section>
      )}

      <section>
        <SectionTitle
          action={
            <button
              type="button"
              onClick={() => onNavigate({ type: 'library' })}
              className="flex items-center gap-1 text-xs font-semibold text-slate-400 transition hover:text-white"
            >
              Ver tudo
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          }
        >
          Adicionadas recentemente
        </SectionTitle>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
          {tracks.slice(0, 10).map((track) => (
            <RecentTrackCard key={track.id} track={track} allIds={allIds} />
          ))}
        </div>
      </section>

      <section>
        <SectionTitle
          action={
            <span className="flex items-center gap-1.5 text-xs text-slate-500">
              <Clock3 className="h-3.5 w-3.5" />
              {formatLongDuration(totalDuration)}
            </span>
          }
        >
          Todas as músicas
        </SectionTitle>
        <TrackList
          tracks={tracks.slice(0, 8)}
          contextIds={allIds}
          emptyState={
            <div className="flex flex-col items-center rounded-xl border border-dashed border-white/10 px-6 py-10 text-center">
              <Music2 className="mb-2 h-7 w-7 text-slate-600" />
              <p className="text-sm text-slate-400">Importa músicas para começar.</p>
              <button type="button" onClick={onOpenImport} className="btn btn-primary mt-4">
                <Upload className="h-4 w-4" />
                Importar músicas
              </button>
            </div>
          }
        />
        {tracks.length > 8 ? (
          <button
            type="button"
            onClick={() => onNavigate({ type: 'library' })}
            className="mt-3 w-full rounded-lg border border-white/[0.06] py-2 text-xs font-semibold text-slate-400 transition hover:border-white/15 hover:text-white"
          >
            Ver as {tracks.length} músicas
          </button>
        ) : null}
      </section>
    </div>
  );
}
