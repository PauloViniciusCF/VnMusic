import { useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Heart,
  ListMusic,
  ListPlus,
  Loader2,
  MinusCircle,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import type { Track } from '../../types';
import { useLibrary } from '../../context/LibraryProvider';
import { usePlayer } from '../../context/PlayerProvider';
import { useToast } from '../../context/ToastProvider';
import { toneClass } from '../../lib/theme';
import { Cover } from '../ui/Cover';
import { Modal } from '../ui/Modal';

interface TrackActionsModalProps {
  track: Track | null;
  open: boolean;
  onClose: () => void;
  contextIds?: string[];
  playlistId?: string;
  playlistName?: string;
  onRequestDelete?: (track: Track) => void;
}

const actionClass =
  'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-slate-200 transition hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/70';

export function TrackActionsModal({
  track,
  open,
  onClose,
  contextIds,
  playlistId,
  playlistName,
  onRequestDelete,
}: TrackActionsModalProps) {
  const {
    playlists,
    likedSet,
    toggleLike,
    addTracksToPlaylist,
    removeTrackFromPlaylist,
    createPlaylist,
    cloudConfigured,
    downloadedSet,
    downloadingSet,
    downloadTrack,
    removeDownload,
  } = useLibrary();
  const { playTrack, addToQueue } = usePlayer();
  const toast = useToast();
  const [view, setView] = useState<'actions' | 'playlists'>('actions');
  const [newName, setNewName] = useState('');

  useEffect(() => {
    if (open) {
      setView('actions');
      setNewName('');
    }
  }, [open, track?.id]);

  if (!track) return null;

  const liked = likedSet.has(track.id);

  const handlePlay = () => {
    playTrack(track.id, contextIds);
    onClose();
  };

  const handleQueue = () => {
    addToQueue(track.id);
    onClose();
  };

  const handleLike = () => {
    toggleLike(track.id);
    toast.success(liked ? 'Removida das curtidas.' : 'Adicionada às músicas curtidas.');
    onClose();
  };

  const handleAdd = (id: string) => {
    const added = addTracksToPlaylist(id, [track.id]);
    if (added) toast.success('Música adicionada à playlist.');
    else toast.info('Esta música já está nessa playlist.');
    onClose();
  };

  const handleRemoveFromPlaylist = () => {
    if (!playlistId) return;
    removeTrackFromPlaylist(playlistId, track.id);
    toast.success('Música removida da playlist.');
    onClose();
  };

  const handleCreate = (event: FormEvent) => {
    event.preventDefault();
    const name = newName.trim();
    if (!name) return;
    createPlaylist(name, '', [track.id]);
    toast.success(`Playlist "${name}" criada com esta música.`);
    onClose();
  };

  const downloaded = downloadedSet.has(track.id);
  const downloading = downloadingSet.has(track.id);

  const handleDownload = async () => {
    if (downloading) return;
    if (downloaded) {
      await removeDownload(track.id);
      onClose();
      return;
    }
    const ok = await downloadTrack(track.id);
    if (ok) onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={view === 'actions' ? 'Opções da música' : 'Adicionar à playlist'}
      icon={
        view === 'actions' ? (
          <Cover track={track} className="h-10 w-10" />
        ) : (
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-500/15 text-blue-400">
            <ListMusic className="h-5 w-5" />
          </div>
        )
      }
      size="sm"
    >
      {view === 'actions' ? (
        <div className="space-y-1">
          <div className="mb-3 flex items-center gap-3 rounded-xl bg-white/[0.04] p-2.5">
            <Cover track={track} className="h-11 w-11" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">{track.title}</p>
              <p className="truncate text-xs text-slate-400">{track.artist}</p>
            </div>
          </div>

          <button type="button" className={actionClass} onClick={handlePlay}>
            <Play className="h-4 w-4 text-blue-400" fill="currentColor" />
            Reproduzir
          </button>
          <button type="button" className={actionClass} onClick={handleQueue}>
            <ListPlus className="h-4 w-4 text-slate-400" />
            Adicionar à fila
          </button>

          {cloudConfigured ? (
            track.audioUrl ? (
              <button
                type="button"
                className={actionClass}
                onClick={handleDownload}
                disabled={downloading}
              >
                {downloading ? (
                  <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
                ) : downloaded ? (
                  <CheckCircle2 className="h-4 w-4 text-blue-400" />
                ) : (
                  <Download className="h-4 w-4 text-slate-400" />
                )}
                <span className="flex-1">
                  {downloading
                    ? 'A baixar para offline…'
                    : downloaded
                      ? 'Remover download'
                      : 'Baixar para offline'}
                </span>
                {downloaded && !downloading ? (
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-blue-400">
                    Offline
                  </span>
                ) : null}
              </button>
            ) : (
              <div className={`${actionClass} cursor-default`}>
                <CheckCircle2 className="h-4 w-4 text-blue-400" />
                <span className="flex-1">Disponível neste dispositivo</span>
              </div>
            )
          ) : null}

          <button type="button" className={actionClass} onClick={() => setView('playlists')}>
            <ListMusic className="h-4 w-4 text-slate-400" />
            <span className="flex-1">Adicionar à playlist</span>
            <ChevronRight className="h-4 w-4 text-slate-500" />
          </button>
          <button type="button" className={actionClass} onClick={handleLike}>
            <Heart
              className={`h-4 w-4 ${liked ? 'text-blue-400' : 'text-slate-400'}`}
              fill={liked ? 'currentColor' : 'none'}
            />
            {liked ? 'Remover das curtidas' : 'Adicionar às curtidas'}
          </button>

          {playlistId ? (
            <button
              type="button"
              className={actionClass}
              onClick={handleRemoveFromPlaylist}
            >
              <MinusCircle className="h-4 w-4 text-slate-400" />
              Remover de {playlistName ?? 'esta playlist'}
            </button>
          ) : null}

          {onRequestDelete ? (
            <button
              type="button"
              className={`${actionClass} text-red-400 hover:bg-red-500/10 hover:text-red-300`}
              onClick={() => {
                onClose();
                onRequestDelete(track);
              }}
            >
              <Trash2 className="h-4 w-4" />
              Eliminar do dispositivo
            </button>
          ) : null}
        </div>
      ) : (
        <div>
          <button
            type="button"
            onClick={() => setView('actions')}
            className="mb-2 flex items-center gap-1 rounded-lg px-1.5 py-1 text-xs font-semibold text-slate-400 transition hover:text-white"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Voltar
          </button>

          <form onSubmit={handleCreate} className="mb-3 flex gap-2">
            <input
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              className="input flex-1 py-2 text-xs"
              placeholder="Nova playlist…"
              maxLength={80}
              aria-label="Nome da nova playlist"
            />
            <button
              type="submit"
              className="btn btn-primary px-3 py-2 text-xs"
              disabled={!newName.trim()}
            >
              <Plus className="h-3.5 w-3.5" />
              Criar
            </button>
          </form>

          {playlists.length === 0 ? (
            <p className="py-4 text-center text-sm text-slate-400">
              Ainda não tens playlists. Cria a primeira acima.
            </p>
          ) : (
            <ul className="max-h-72 space-y-1 overflow-y-auto">
              {playlists.map((playlist) => {
                const contains = playlist.trackIds.includes(track.id);
                return (
                  <li key={playlist.id}>
                    <button
                      type="button"
                      onClick={() => handleAdd(playlist.id)}
                      disabled={contains}
                      className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-white/[0.06] disabled:cursor-default disabled:opacity-70"
                    >
                      <div
                        className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-gradient-to-br ${toneClass(
                          playlist.tone
                        )}`}
                      >
                        <ListMusic className="h-4 w-4 text-white/85" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-100">
                          {playlist.name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {playlist.trackIds.length}{' '}
                          {playlist.trackIds.length === 1 ? 'música' : 'músicas'}
                        </p>
                      </div>
                      {contains ? (
                        <Check className="h-4 w-4 text-blue-400" />
                      ) : (
                        <Plus className="h-4 w-4 text-slate-500" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </Modal>
  );
}
