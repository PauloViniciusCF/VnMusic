import { useState, type ReactNode } from 'react';
import {
  CheckCircle2,
  Download,
  Heart,
  Loader2,
  MoreHorizontal,
  Music2,
  Play,
} from 'lucide-react';
import type { Track } from '../../types';
import { useLibrary } from '../../context/LibraryProvider';
import { usePlayer } from '../../context/PlayerProvider';
import { useToast } from '../../context/ToastProvider';
import { formatRelative, formatTime } from '../../lib/format';
import { Cover } from '../ui/Cover';
import { Eq } from '../ui/Eq';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { TrackActionsModal } from './TrackActionsModal';

interface TrackListProps {
  tracks: Track[];
  contextIds: string[];
  playlistId?: string;
  playlistName?: string;
  emptyState?: ReactNode;
  allowDelete?: boolean;
}

export function TrackList({
  tracks,
  contextIds,
  playlistId,
  playlistName,
  emptyState,
  allowDelete = true,
}: TrackListProps) {
  const { currentTrack, isPlaying, playTrack } = usePlayer();
  const {
    likedSet,
    toggleLike,
    deleteTracks,
    cloudConfigured,
    downloadedSet,
    downloadingSet,
    downloadTrack,
    removeDownload,
  } = useLibrary();
  const toast = useToast();
  const [menuTrack, setMenuTrack] = useState<Track | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Track | null>(null);
  const [deleting, setDeleting] = useState(false);

  if (!tracks.length) {
    return (
      <>
        {emptyState ?? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 px-6 py-12 text-center">
            <Music2 className="mb-3 h-8 w-8 text-slate-600" />
            <p className="text-sm text-slate-400">Ainda não há músicas aqui.</p>
          </div>
        )}
      </>
    );
  }

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteTracks([deleteTarget.id]);
      toast.success('Música eliminada do dispositivo.');
      setDeleteTarget(null);
    } catch (cause) {
      console.error(cause);
      toast.error('Não foi possível eliminar a música.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <div className="w-full">
        <div className="hidden grid-cols-[28px_minmax(0,1fr)_minmax(0,0.8fr)_110px] items-center gap-3 border-b border-white/[0.06] px-2.5 pb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500 md:grid lg:grid-cols-[28px_minmax(0,1fr)_minmax(0,0.8fr)_110px_110px]">
          <span className="text-center">#</span>
          <span>Título</span>
          <span>Álbum</span>
          <span className="hidden lg:block">Adicionada</span>
          <span className="pr-9 text-right">Duração</span>
        </div>

        <ul className="mt-1 space-y-0.5">
          {tracks.map((track, index) => {
            const active = currentTrack?.id === track.id;
            const liked = likedSet.has(track.id);

            return (
              <li key={track.id}>
                <div
                  role="button"
                  tabIndex={0}
                  aria-label={`Reproduzir ${track.title} de ${track.artist}`}
                  onClick={() => playTrack(track.id, contextIds)}
                  onKeyDown={(event) => {
                    if (event.target !== event.currentTarget) return;
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      playTrack(track.id, contextIds);
                    }
                  }}
                  className={`group grid cursor-pointer grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-3 rounded-lg px-2 py-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60 md:grid-cols-[28px_minmax(0,1fr)_minmax(0,0.8fr)_110px] md:px-2.5 lg:grid-cols-[28px_minmax(0,1fr)_minmax(0,0.8fr)_110px_110px] ${
                    active ? 'bg-blue-500/[0.08]' : 'hover:bg-white/[0.05]'
                  }`}
                >
                  <div className="relative flex h-6 w-6 items-center justify-center">
                    {active ? (
                      <Eq playing={isPlaying} />
                    ) : (
                      <span className="text-xs tabular-nums text-slate-500">{index + 1}</span>
                    )}
                    <Play
                      className="absolute h-4 w-4 text-white opacity-0 transition group-hover:opacity-100"
                      fill="currentColor"
                      aria-hidden="true"
                    />
                  </div>

                  <div className="flex min-w-0 items-center gap-3">
                    <Cover track={track} className="h-10 w-10" />
                    <div className="min-w-0">
                      <p
                        className={`truncate text-sm font-medium ${
                          active ? 'text-blue-400' : 'text-slate-100'
                        }`}
                      >
                        {track.title}
                      </p>
                      <p className="truncate text-xs text-slate-400">{track.artist}</p>
                    </div>
                  </div>

                  <p className="hidden truncate text-xs text-slate-400 md:block">{track.album}</p>

                  <p className="hidden text-xs text-slate-500 lg:block">
                    {formatRelative(track.addedAt)}
                  </p>

                  <div className="flex items-center justify-end gap-0.5">
                    {cloudConfigured ? (
                      <button
                        type="button"
                        onClick={async (event) => {
                          event.stopPropagation();
                          if (downloadingSet.has(track.id)) return;
                          if (downloadedSet.has(track.id)) {
                            if (track.audioUrl) await removeDownload(track.id);
                            else toast.info('Esta música está sempre disponível neste dispositivo.');
                          } else {
                            await downloadTrack(track.id);
                          }
                        }}
                        className={`icon-btn h-8 w-8 ${
                          downloadedSet.has(track.id)
                            ? 'text-blue-400 opacity-100'
                            : 'opacity-60 hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100'
                        }`}
                        aria-label={
                          downloadingSet.has(track.id)
                            ? `A baixar ${track.title}`
                            : downloadedSet.has(track.id)
                              ? track.audioUrl
                                ? `Remover download de ${track.title}`
                                : `${track.title} está disponível offline`
                              : `Baixar ${track.title} para offline`
                        }
                        title={
                          downloadedSet.has(track.id)
                            ? track.audioUrl
                              ? 'Disponível offline — clica para remover o download'
                              : 'Disponível offline'
                            : 'Baixar para offline'
                        }
                      >
                        {downloadingSet.has(track.id) ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : downloadedSet.has(track.id) ? (
                          <CheckCircle2 className="h-4 w-4" />
                        ) : (
                          <Download className="h-4 w-4" />
                        )}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        toggleLike(track.id);
                        toast.success(
                          liked ? 'Removida das curtidas.' : 'Adicionada às músicas curtidas.'
                        );
                      }}
                      className={`icon-btn h-8 w-8 ${
                        liked
                          ? 'text-blue-400 opacity-100'
                          : 'opacity-60 hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100'
                      }`}
                      aria-label={liked ? 'Remover das curtidas' : 'Adicionar às curtidas'}
                    >
                      <Heart className="h-4 w-4" fill={liked ? 'currentColor' : 'none'} />
                    </button>
                    <span className="hidden w-9 text-right text-xs tabular-nums text-slate-400 sm:block">
                      {formatTime(track.duration)}
                    </span>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        setMenuTrack(track);
                      }}
                      className="icon-btn h-8 w-8 opacity-60 sm:opacity-0 sm:group-hover:opacity-100"
                      aria-label={`Mais opções para ${track.title}`}
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <TrackActionsModal
        track={menuTrack}
        open={Boolean(menuTrack)}
        onClose={() => setMenuTrack(null)}
        contextIds={contextIds}
        playlistId={playlistId}
        playlistName={playlistName}
        onRequestDelete={allowDelete ? (track) => setDeleteTarget(track) : undefined}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Eliminar música?"
        description={`"${deleteTarget?.title ?? ''}" será removida do dispositivo, de todas as playlists e das músicas curtidas. Esta ação não pode ser desfeita.`}
        confirmLabel="Eliminar"
        busy={deleting}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </>
  );
}
