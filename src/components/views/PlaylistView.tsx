import { useState } from 'react';
import {
  CheckCircle2,
  Clock3,
  Download,
  ListMusic,
  Loader2,
  Music2,
  Pencil,
  Play,
  Plus,
  Shuffle,
  Trash2,
  Upload,
} from 'lucide-react';
import type { View } from '../../types';
import { useLibrary } from '../../context/LibraryProvider';
import { usePlayer } from '../../context/PlayerProvider';
import { useToast } from '../../context/ToastProvider';
import { formatLongDuration, trackCountLabel } from '../../lib/format';
import { PlaylistCover } from '../ui/Cover';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { PlaylistFormModal } from '../ui/PlaylistFormModal';
import { TrackList } from '../tracks/TrackList';
import { AddTracksModal } from '../playlist/AddTracksModal';

interface PlaylistViewProps {
  playlistId: string;
  onNavigate: (view: View) => void;
  onOpenImport: (playlistId?: string) => void;
}

export function PlaylistView({ playlistId, onNavigate, onOpenImport }: PlaylistViewProps) {
  const {
    playlists,
    resolveTracks,
    deletePlaylist,
    cloudConfigured,
    downloadedSet,
    playlistDownload,
    downloadPlaylist,
  } = useLibrary();
  const { playCollection } = usePlayer();
  const toast = useToast();
  const [editOpen, setEditOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const playlist = playlists.find((item) => item.id === playlistId);

  if (!playlist) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-dashed border-white/10 px-6 py-20 text-center animate-fade-in">
        <ListMusic className="mb-3 h-9 w-9 text-slate-600" />
        <h1 className="text-lg font-semibold text-white">Playlist não encontrada</h1>
        <p className="mt-2 text-sm text-slate-400">Esta playlist pode ter sido eliminada.</p>
        <button
          type="button"
          onClick={() => onNavigate({ type: 'library' })}
          className="btn btn-primary mt-5"
        >
          Voltar à biblioteca
        </button>
      </div>
    );
  }

  const tracks = resolveTracks(playlist.trackIds);
  const trackIds = tracks.map((track) => track.id);
  const totalDuration = tracks.reduce((sum, track) => sum + (track.duration || 0), 0);
  const cloudTracks = tracks.filter((track) => track.audioUrl);
  const pendingDownloads = cloudTracks.filter((track) => !downloadedSet.has(track.id)).length;
  const downloadingThis = playlistDownload?.playlistId === playlist.id;

  const handleDelete = () => {
    deletePlaylist(playlist.id);
    toast.success(`Playlist "${playlist.name}" eliminada.`);
    setDeleteOpen(false);
    onNavigate({ type: 'library' });
  };

  return (
    <div className="animate-fade-in">
      <section className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-gradient-to-b from-blue-800/25 via-surface-850 to-surface-900 p-5 sm:p-7">
        <div className="pointer-events-none absolute -left-16 -top-24 h-64 w-64 rounded-full bg-blue-500/20 blur-3xl" />
        <div className="relative flex flex-col items-center gap-5 text-center sm:flex-row sm:items-end sm:text-left">
          <PlaylistCover
            tracks={tracks}
            tone={playlist.tone}
            className="h-40 w-40 shrink-0 shadow-2xl sm:h-48 sm:w-48"
            rounded="rounded-xl"
            iconClassName="h-14 w-14"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-blue-300/80">
              Playlist
            </p>
            <h1 className="mt-1 text-balance text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              {playlist.name}
            </h1>
            {playlist.description ? (
              <p className="mt-2 line-clamp-2 text-sm text-slate-300">{playlist.description}</p>
            ) : null}
            <p className="mt-2 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs text-slate-400 sm:justify-start">
              <span className="font-medium text-slate-300">VnMusic</span>
              <span aria-hidden>·</span>
              <span>{trackCountLabel(tracks.length)}</span>
              <span aria-hidden>·</span>
              <span className="flex items-center gap-1">
                <Clock3 className="h-3 w-3" />
                {formatLongDuration(totalDuration)}
              </span>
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
          <button type="button" onClick={() => setAddOpen(true)} className="btn btn-outline">
            <Plus className="h-4 w-4" />
            Adicionar músicas
          </button>
          <button
            type="button"
            onClick={() => onOpenImport(playlist.id)}
            className="btn btn-outline"
          >
            <Upload className="h-4 w-4" />
            Importar
          </button>
          {cloudConfigured && cloudTracks.length ? (
            <button
              type="button"
              onClick={() => void downloadPlaylist(playlist.id)}
              disabled={downloadingThis || pendingDownloads === 0}
              className="btn btn-outline"
              title={
                pendingDownloads === 0
                  ? 'Todas as músicas desta playlist estão disponíveis offline'
                  : 'Baixar as músicas desta playlist para ouvir sem internet'
              }
            >
              {downloadingThis ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : pendingDownloads === 0 ? (
                <CheckCircle2 className="h-4 w-4 text-blue-400" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              {downloadingThis
                ? `A baixar ${playlistDownload.current}/${playlistDownload.total}`
                : pendingDownloads === 0
                  ? 'Disponível offline'
                  : `Baixar para offline (${pendingDownloads})`}
            </button>
          ) : null}
          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              className="icon-btn"
              aria-label="Editar playlist"
              title="Editar playlist"
            >
              <Pencil className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="icon-btn hover:text-red-400"
              aria-label="Eliminar playlist"
              title="Eliminar playlist"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      <section className="mt-6">
        <TrackList
          tracks={tracks}
          contextIds={trackIds}
          playlistId={playlist.id}
          playlistName={playlist.name}
          emptyState={
            <div className="flex flex-col items-center rounded-2xl border border-dashed border-white/10 px-6 py-14 text-center">
              <div className="grid h-16 w-16 place-items-center rounded-2xl bg-blue-500/10">
                <Music2 className="h-7 w-7 text-blue-400/70" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-white">
                Esta playlist ainda está vazia
              </h2>
              <p className="mt-1.5 max-w-sm text-sm text-slate-400">
                Adiciona músicas da tua biblioteca ou importa novos ficheiros diretamente para esta
                playlist.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setAddOpen(true)}
                  className="btn btn-primary"
                >
                  <Plus className="h-4 w-4" />
                  Adicionar músicas
                </button>
                <button
                  type="button"
                  onClick={() => onOpenImport(playlist.id)}
                  className="btn btn-outline"
                >
                  <Upload className="h-4 w-4" />
                  Importar ficheiros
                </button>
              </div>
            </div>
          }
        />
      </section>

      <PlaylistFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        playlist={playlist}
      />
      <AddTracksModal open={addOpen} playlist={playlist} onClose={() => setAddOpen(false)} />
      <ConfirmDialog
        open={deleteOpen}
        title="Eliminar playlist?"
        description={`A playlist "${playlist.name}" será eliminada. As músicas continuam na tua biblioteca.`}
        confirmLabel="Eliminar playlist"
        onConfirm={handleDelete}
        onClose={() => setDeleteOpen(false)}
      />
    </div>
  );
}
