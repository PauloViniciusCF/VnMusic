import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type {
  CloudStatus,
  DownloadSummary,
  ImportProgress,
  ImportReport,
  Playlist,
  PlaylistDownloadState,
  PlaylistFormValues,
  StorageInfo,
  Track,
  UploadSummary,
} from '../types';
import { isAudioFile, probeDuration, readAudioTags } from '../lib/audioTags';
import {
  deleteAllRemoteData,
  deleteRemotePlaylist,
  deleteRemoteTrack,
  fetchRemotePlaylists,
  fetchRemoteTracks,
  saveRemotePlaylist,
  saveRemoteTrack,
  subscribeToRemoteChanges,
  uploadTrackAssets,
} from '../lib/cloud';
import { releaseAllCovers, releaseCoverUrl } from '../lib/covers';
import {
  clearAll,
  deleteAudio,
  deleteTracks as deleteTracksFromDb,
  getAllTracks,
  getAudio as getAudioBlob,
  getCover as getCoverBlob,
  getLocalAudioIds,
  putAudio,
  putCover,
  putTrack,
  putTrackMeta,
  putTracksMeta,
} from '../lib/db';
import { newId } from '../lib/id';
import { cleanFileName, parseFileName } from '../lib/format';
import {
  loadLiked,
  loadPlaylists,
  loadSettings,
  loadTombstones,
  saveLiked,
  savePlaylists,
  saveSettings,
  saveTombstones,
  type Tombstones,
} from '../lib/storage';
import { isSupabaseConfigured } from '../lib/supabase';
import { useToast } from './ToastProvider';

export interface ImportOptions {
  playlistId?: string;
  onProgress?: (progress: ImportProgress) => void;
}

interface LibraryContextValue {
  tracks: Track[];
  tracksById: Map<string, Track>;
  playlists: Playlist[];
  liked: string[];
  likedSet: Set<string>;
  ready: boolean;
  error: string | null;
  importFiles: (files: File[], options?: ImportOptions) => Promise<ImportReport>;
  createPlaylist: (name: string, description?: string, trackIds?: string[]) => Playlist;
  updatePlaylist: (id: string, values: PlaylistFormValues) => void;
  deletePlaylist: (id: string) => void;
  addTracksToPlaylist: (playlistId: string, trackIds: string[]) => number;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => void;
  toggleLike: (trackId: string) => void;
  deleteTracks: (ids: string[]) => Promise<void>;
  resetLibrary: () => Promise<void>;
  resolveTracks: (ids: string[]) => Track[];
  storageInfo: StorageInfo | null;
  refreshStorage: () => void;
  offlineSim: boolean;
  setOfflineSim: (value: boolean) => void;
  isOffline: boolean;
  installAvailable: boolean;
  isInstalled: boolean;
  promptInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
  /** Nuvem */
  cloudConfigured: boolean;
  cloudStatus: CloudStatus;
  lastSyncedAt: number | null;
  syncNow: () => Promise<void>;
  uploadLocalTracks: () => Promise<UploadSummary>;
  /** Downloads offline */
  downloadedSet: Set<string>;
  downloadingSet: Set<string>;
  playlistDownload: PlaylistDownloadState | null;
  downloadTrack: (id: string, options?: { silent?: boolean }) => Promise<boolean>;
  removeDownload: (id: string) => Promise<void>;
  downloadPlaylist: (playlistId: string) => Promise<DownloadSummary>;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

export function useLibrary(): LibraryContextValue {
  const context = useContext(LibraryContext);
  if (!context) throw new Error('useLibrary deve ser usado dentro de LibraryProvider.');
  return context;
}

function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const navigatorWithStandalone = navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    navigatorWithStandalone.standalone === true
  );
}

function inferMime(file: File): string {
  if (file.type) return file.type;
  const extension = file.name.split('.').pop()?.toLowerCase();
  switch (extension) {
    case 'mp3':
      return 'audio/mpeg';
    case 'm4a':
      return 'audio/mp4';
    case 'flac':
      return 'audio/flac';
    case 'wav':
      return 'audio/wav';
    case 'ogg':
    case 'oga':
      return 'audio/ogg';
    case 'opus':
      return 'audio/opus';
    case 'aac':
      return 'audio/aac';
    default:
      return 'audio/mpeg';
  }
}

function sortTracks(a: Track, b: Track): number {
  return b.addedAt - a.addedAt || a.title.localeCompare(b.title);
}

function sortPlaylists(a: Playlist, b: Playlist): number {
  return b.updatedAt - a.updatedAt;
}

export function LibraryProvider({ children }: { children: ReactNode }) {
  const toast = useToast();
  const [tracks, setTracks] = useState<Track[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>(() => loadPlaylists());
  const [liked, setLiked] = useState<string[]>(() => loadLiked());
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [storageInfo, setStorageInfo] = useState<StorageInfo | null>(null);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [offlineSim, setOfflineSim] = useState(() => loadSettings().offlineSim);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(() => isStandalone());

  const [downloaded, setDownloaded] = useState<Set<string>>(() => new Set());
  const [downloading, setDownloading] = useState<Set<string>>(() => new Set());
  const [playlistDownload, setPlaylistDownload] = useState<PlaylistDownloadState | null>(null);

  const [cloudStatus, setCloudStatus] = useState<CloudStatus>(
    isSupabaseConfigured ? 'idle' : 'disabled'
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [tombstones, setTombstones] = useState<Tombstones>(() => loadTombstones());

  const existingKeys = useRef(new Set<string>());
  const tracksRef = useRef(tracks);
  const playlistsRef = useRef(playlists);
  const downloadedRef = useRef(downloaded);
  const downloadingRef = useRef(downloading);
  const tombstonesRef = useRef(tombstones);
  const flushingRef = useRef(false);
  const pullCloudRef = useRef<() => Promise<boolean>>(async () => false);

  const cloudConfigured = isSupabaseConfigured;
  const isOffline = offlineSim || !online;

  const tracksById = useMemo(
    () => new Map(tracks.map((track) => [track.id, track])),
    [tracks]
  );
  const likedSet = useMemo(() => new Set(liked), [liked]);
  const resolveTracks = useCallback(
    (ids: string[]) =>
      ids.map((id) => tracksById.get(id)).filter((track): track is Track => Boolean(track)),
    [tracksById]
  );

  useEffect(() => {
    tracksRef.current = tracks;
  }, [tracks]);

  useEffect(() => {
    playlistsRef.current = playlists;
  }, [playlists]);

  useEffect(() => {
    downloadedRef.current = downloaded;
  }, [downloaded]);

  useEffect(() => {
    downloadingRef.current = downloading;
  }, [downloading]);

  useEffect(() => {
    tombstonesRef.current = tombstones;
    saveTombstones(tombstones);
  }, [tombstones]);

  const refreshStorage = useCallback(async () => {
    if (!navigator.storage?.estimate) return;
    try {
      const estimate = await navigator.storage.estimate();
      setStorageInfo({ usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 });
    } catch {
      // Ignorar — a API pode estar bloqueada em modo privado.
    }
  }, []);

  const refreshDownloaded = useCallback(async () => {
    try {
      setDownloaded(await getLocalAudioIds());
    } catch (cause) {
      console.warn('Não foi possível ler os downloads locais:', cause);
    }
  }, []);

  // ---------------------------------------------------------------- nuvem ---

  const markTombstones = useCallback(
    (kind: 'track' | 'playlist', ids: string[]) => {
      if (!cloudConfigured || !ids.length) return;
      const key = kind === 'track' ? 'trackIds' : 'playlistIds';
      const current = tombstonesRef.current;
      const merged: Tombstones = {
        ...current,
        [key]: [...new Set([...current[key], ...ids])],
      };
      tombstonesRef.current = merged;
      setTombstones(merged);
    },
    [cloudConfigured]
  );

  const flushTombstones = useCallback(async () => {
    if (!cloudConfigured) return;
    if (offlineSim || !navigator.onLine) {
      setCloudStatus('offline');
      return;
    }
    if (flushingRef.current) return;
    const snapshot = tombstonesRef.current;
    if (!snapshot.trackIds.length && !snapshot.playlistIds.length) return;

    flushingRef.current = true;
    const removedTracks = new Set<string>();
    const removedPlaylists = new Set<string>();
    try {
      for (const id of snapshot.trackIds) {
        try {
          await deleteRemoteTrack(id);
          removedTracks.add(id);
        } catch (cause) {
          console.warn('Falha ao eliminar a música na nuvem:', cause);
        }
      }
      for (const id of snapshot.playlistIds) {
        try {
          await deleteRemotePlaylist(id);
          removedPlaylists.add(id);
        } catch (cause) {
          console.warn('Falha ao eliminar a playlist na nuvem:', cause);
        }
      }

      if (removedTracks.size || removedPlaylists.size) {
        const next: Tombstones = {
          trackIds: tombstonesRef.current.trackIds.filter((id) => !removedTracks.has(id)),
          playlistIds: tombstonesRef.current.playlistIds.filter(
            (id) => !removedPlaylists.has(id)
          ),
        };
        tombstonesRef.current = next;
        setTombstones(next);
      }

      const failed =
        removedTracks.size < snapshot.trackIds.length ||
        removedPlaylists.size < snapshot.playlistIds.length;
      if (failed) setCloudStatus('error');
    } finally {
      flushingRef.current = false;
    }
  }, [cloudConfigured, offlineSim]);

  const pushPlaylist = useCallback(
    async (playlist: Playlist, options: { silent?: boolean } = {}): Promise<boolean> => {
      if (!cloudConfigured) return false;
      if (offlineSim || !navigator.onLine) {
        setCloudStatus('offline');
        return false;
      }
      try {
        await saveRemotePlaylist(playlist);
        setPlaylists((current) =>
          current.map((item) => (item.id === playlist.id ? { ...item, remote: true } : item))
        );
        setLastSyncedAt(Date.now());
        setCloudStatus('synced');
        return true;
      } catch (cause) {
        console.error(cause);
        setCloudStatus('error');
        if (!options.silent) {
          toast.error('Não foi possível sincronizar a playlist. Vamos tentar novamente.');
        }
        return false;
      }
    },
    [cloudConfigured, offlineSim, toast]
  );

  const pullCloud = useCallback(async (): Promise<boolean> => {
    if (!cloudConfigured) return false;
    if (offlineSim || !navigator.onLine) {
      setCloudStatus('offline');
      return false;
    }

    setCloudStatus('syncing');
    try {
      await flushTombstones();
      const [remoteTracks, remotePlaylists] = await Promise.all([
        fetchRemoteTracks(),
        fetchRemotePlaylists(),
      ]);

      const deletedTrackIds = new Set(tombstonesRef.current.trackIds);
      const deletedPlaylistIds = new Set(tombstonesRef.current.playlistIds);
      const liveRemoteTracks = remoteTracks.filter((track) => !deletedTrackIds.has(track.id));
      const liveRemotePlaylists = remotePlaylists.filter(
        (playlist) => !deletedPlaylistIds.has(playlist.id)
      );
      const remoteTrackIds = new Set(liveRemoteTracks.map((track) => track.id));

      const currentTracks = tracksRef.current;
      const removedRemoteIds = currentTracks
        .filter((track) => track.remote && !remoteTrackIds.has(track.id))
        .map((track) => track.id);

      setTracks((current) => {
        const merged = new Map<string, Track>();
        for (const track of current) {
          if (!track.remote) merged.set(track.id, track);
        }
        for (const track of liveRemoteTracks) merged.set(track.id, track);
        return [...merged.values()].sort(sortTracks);
      });

      if (removedRemoteIds.length) {
        removedRemoteIds.forEach(releaseCoverUrl);
        void deleteTracksFromDb(removedRemoteIds);
        setDownloaded((current) => {
          const next = new Set(current);
          removedRemoteIds.forEach((id) => next.delete(id));
          return next;
        });
      }

      if (liveRemoteTracks.length) {
        void putTracksMeta(liveRemoteTracks).catch((cause) => {
          console.warn('Não foi possível guardar os metadados da nuvem:', cause);
        });
      }

      const currentPlaylists = playlistsRef.current;
      const mergedPlaylists = new Map<string, Playlist>();
      for (const playlist of liveRemotePlaylists) mergedPlaylists.set(playlist.id, playlist);

      const toPush: Playlist[] = [];
      for (const local of currentPlaylists) {
        if (deletedPlaylistIds.has(local.id)) continue;
        const remote = mergedPlaylists.get(local.id);
        if (!remote) {
          if (!local.remote) {
            mergedPlaylists.set(local.id, local);
            toPush.push(local);
          }
          // Playlist sincronizada que já não existe na nuvem foi eliminada
          // noutro dispositivo: desaparece também aqui.
          continue;
        }
        if (local.updatedAt > remote.updatedAt) {
          const updated: Playlist = { ...local, remote: true };
          mergedPlaylists.set(local.id, updated);
          toPush.push(updated);
        }
      }

      setPlaylists([...mergedPlaylists.values()].sort(sortPlaylists));
      for (const playlist of toPush) void pushPlaylist(playlist, { silent: true });

      setLastSyncedAt(Date.now());
      setCloudStatus('synced');
      return true;
    } catch (cause) {
      console.error(cause);
      setCloudStatus('error');
      return false;
    }
  }, [cloudConfigured, offlineSim, flushTombstones, pushPlaylist]);

  useEffect(() => {
    pullCloudRef.current = pullCloud;
  }, [pullCloud]);

  const syncNow = useCallback(async () => {
    if (!cloudConfigured) {
      toast.info('Configura as variáveis do Supabase para ativar a sincronização.');
      return;
    }
    const ok = await pullCloud();
    if (ok) toast.success('Sincronização concluída.');
    else if (navigator.onLine && !offlineSim) {
      toast.error('Não foi possível sincronizar. Verifica o projeto Supabase.');
    }
  }, [cloudConfigured, offlineSim, pullCloud, toast]);

  // ------------------------------------------------------------- playlists ---

  const createPlaylist = useCallback(
    (name: string, description = '', trackIds: string[] = []): Playlist => {
      const now = Date.now();
      const playlist: Playlist = {
        id: newId(),
        name: name.trim() || 'Nova playlist',
        description: description.trim(),
        trackIds: [...new Set(trackIds)],
        createdAt: now,
        updatedAt: now,
        tone: Math.floor(Math.random() * 6),
      };
      setPlaylists((current) => [playlist, ...current]);
      void pushPlaylist(playlist);
      return playlist;
    },
    [pushPlaylist]
  );

  const updatePlaylist = useCallback(
    (id: string, values: PlaylistFormValues) => {
      const target = playlistsRef.current.find((playlist) => playlist.id === id);
      if (!target) return;
      const updated: Playlist = {
        ...target,
        name: values.name.trim() || target.name,
        description: values.description.trim(),
        updatedAt: Date.now(),
      };
      setPlaylists((current) =>
        current.map((playlist) => (playlist.id === id ? updated : playlist))
      );
      void pushPlaylist(updated);
    },
    [pushPlaylist]
  );

  const deletePlaylist = useCallback(
    (id: string) => {
      setPlaylists((current) => current.filter((playlist) => playlist.id !== id));
      if (cloudConfigured) {
        markTombstones('playlist', [id]);
        void flushTombstones();
      }
    },
    [cloudConfigured, markTombstones, flushTombstones]
  );

  const addTracksToPlaylist = useCallback(
    (playlistId: string, trackIds: string[]): number => {
      const target = playlistsRef.current.find((playlist) => playlist.id === playlistId);
      if (!target) return 0;
      const fresh = trackIds.filter((id) => !target.trackIds.includes(id));
      if (!fresh.length) return 0;
      const updated: Playlist = {
        ...target,
        trackIds: [...target.trackIds, ...fresh],
        updatedAt: Date.now(),
      };
      setPlaylists((current) =>
        current.map((playlist) => (playlist.id === playlistId ? updated : playlist))
      );
      void pushPlaylist(updated);
      return fresh.length;
    },
    [pushPlaylist]
  );

  const removeTrackFromPlaylist = useCallback(
    (playlistId: string, trackId: string) => {
      const target = playlistsRef.current.find((playlist) => playlist.id === playlistId);
      if (!target) return;
      const updated: Playlist = {
        ...target,
        trackIds: target.trackIds.filter((id) => id !== trackId),
        updatedAt: Date.now(),
      };
      setPlaylists((current) =>
        current.map((playlist) => (playlist.id === playlistId ? updated : playlist))
      );
      void pushPlaylist(updated);
    },
    [pushPlaylist]
  );

  const toggleLike = useCallback((trackId: string) => {
    setLiked((current) =>
      current.includes(trackId)
        ? current.filter((id) => id !== trackId)
        : [trackId, ...current]
    );
  }, []);

  // -------------------------------------------------------------- músicas ---

  const deleteTracks = useCallback(
    async (ids: string[]) => {
      if (!ids.length) return;
      const deleting = new Set(ids);
      await deleteTracksFromDb(ids);
      ids.forEach(releaseCoverUrl);
      setTracks((current) => current.filter((track) => !deleting.has(track.id)));
      setPlaylists((current) =>
        current.map((playlist) => {
          const kept = playlist.trackIds.filter((id) => !deleting.has(id));
          if (kept.length === playlist.trackIds.length) return playlist;
          const updated = { ...playlist, trackIds: kept, updatedAt: Date.now() };
          void pushPlaylist(updated);
          return updated;
        })
      );
      setLiked((current) => current.filter((id) => !deleting.has(id)));
      setDownloaded((current) => {
        const next = new Set(current);
        ids.forEach((id) => next.delete(id));
        return next;
      });
      if (cloudConfigured) {
        markTombstones('track', ids);
        void flushTombstones();
      }
      void refreshStorage();
    },
    [
      cloudConfigured,
      flushTombstones,
      markTombstones,
      pushPlaylist,
      refreshStorage,
    ]
  );

  const resetLibrary = useCallback(async () => {
    if (cloudConfigured) {
      if (offlineSim || !navigator.onLine) {
        throw new Error(
          'Precisas de internet para apagar a biblioteca sincronizada na nuvem.'
        );
      }
      await deleteAllRemoteData();
      const empty: Tombstones = { trackIds: [], playlistIds: [] };
      tombstonesRef.current = empty;
      setTombstones(empty);
    }
    await clearAll();
    releaseAllCovers();
    setTracks([]);
    setLiked([]);
    setPlaylists([]);
    setDownloaded(new Set());
    setStorageInfo(null);
    void refreshStorage();
  }, [cloudConfigured, offlineSim, refreshStorage]);

  // -------------------------------------------------------------- offline ---

  const downloadTrack = useCallback(
    async (id: string, options: { silent?: boolean } = {}): Promise<boolean> => {
      const track = tracksById.get(id);
      if (!track) return false;

      if (downloadedRef.current.has(id)) {
        if (!options.silent) toast.info('Esta música já está disponível offline.');
        return true;
      }
      if (downloadingRef.current.has(id)) return false;

      if (!track.audioUrl) {
        const local = await getAudioBlob(id);
        if (local) {
          setDownloaded((current) => new Set(current).add(id));
          return true;
        }
        if (!options.silent) toast.error('Esta música já não está disponível localmente.');
        return false;
      }

      if (offlineSim || !navigator.onLine) {
        if (!options.silent) {
          toast.error('Sem ligação à internet. Liga-te para baixar esta música.');
        }
        return false;
      }

      setDownloading((current) => new Set(current).add(id));
      try {
        const response = await fetch(track.audioUrl);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const blob = await response.blob();
        await putAudio(id, blob);

        if (track.coverUrl) {
          try {
            const coverResponse = await fetch(track.coverUrl);
            if (coverResponse.ok) await putCover(id, await coverResponse.blob());
          } catch (cause) {
            console.warn('Não foi possível guardar a capa offline:', cause);
          }
        }

        setDownloaded((current) => new Set(current).add(id));
        if (!options.silent) toast.success(`"${track.title}" disponível offline.`);
        void refreshStorage();
        return true;
      } catch (cause) {
        console.error(cause);
        if (!options.silent) toast.error('Não foi possível baixar esta música.');
        return false;
      } finally {
        setDownloading((current) => {
          const next = new Set(current);
          next.delete(id);
          return next;
        });
      }
    },
    [offlineSim, refreshStorage, toast, tracksById]
  );

  const removeDownload = useCallback(
    async (id: string) => {
      const track = tracksById.get(id);
      if (!track) return;
      if (!track.audioUrl) {
        toast.info('Esta música só existe neste dispositivo e não pode ser removida.');
        return;
      }
      await deleteAudio(id);
      setDownloaded((current) => {
        const next = new Set(current);
        next.delete(id);
        return next;
      });
      void refreshStorage();
      toast.success('Download removido. A música continua disponível por streaming.');
    },
    [refreshStorage, toast, tracksById]
  );

  const downloadPlaylist = useCallback(
    async (playlistId: string): Promise<DownloadSummary> => {
      const playlist = playlistsRef.current.find((item) => item.id === playlistId);
      const summary: DownloadSummary = { downloaded: 0, skipped: 0, failed: 0 };
      if (!playlist) return summary;

      const list = resolveTracks(playlist.trackIds).filter((track) => track.audioUrl);
      if (!list.length) {
        toast.info('Esta playlist não tem músicas na nuvem para baixar.');
        return summary;
      }
      if (offlineSim || !navigator.onLine) {
        toast.error('Sem ligação à internet. Liga-te para baixar a playlist.');
        return summary;
      }

      const pending = list.filter((track) => !downloadedRef.current.has(track.id));
      summary.skipped = list.length - pending.length;
      if (!pending.length) {
        toast.info('Toda a playlist já está disponível offline.');
        return summary;
      }

      setPlaylistDownload({ playlistId, current: 0, total: pending.length });
      try {
        for (let index = 0; index < pending.length; index += 1) {
          setPlaylistDownload({
            playlistId,
            current: index + 1,
            total: pending.length,
          });
          const ok = await downloadTrack(pending[index].id, { silent: true });
          if (ok) summary.downloaded += 1;
          else summary.failed += 1;
        }
      } finally {
        setPlaylistDownload(null);
      }

      if (summary.failed) {
        toast.error(
          `${summary.downloaded} baixadas, ${summary.failed} com erro. Tenta novamente.`
        );
      } else {
        toast.success(`Playlist "${playlist.name}" disponível offline.`);
      }
      return summary;
    },
    [downloadTrack, offlineSim, resolveTracks, toast]
  );

  const uploadLocalTracks = useCallback(async (): Promise<UploadSummary> => {
    const summary: UploadSummary = { uploaded: 0, failed: 0 };
    if (!cloudConfigured) return summary;
    if (offlineSim || !navigator.onLine) {
      toast.error('Sem ligação à internet.');
      return summary;
    }

    const pendingTracks = tracksRef.current.filter((track) => !track.remote);
    if (!pendingTracks.length) {
      toast.info('Não há músicas locais por enviar.');
      return summary;
    }

    setCloudStatus('syncing');
    for (const track of pendingTracks) {
      try {
        const audio = await getAudioBlob(track.id);
        if (!audio) {
          summary.failed += 1;
          continue;
        }
        const cover = track.hasCover ? await getCoverBlob(track.id) : undefined;
        const assets = await uploadTrackAssets(track, audio, cover ?? null);
        const updated: Track = {
          ...track,
          audioUrl: assets.audioUrl,
          coverUrl: assets.coverUrl ?? track.coverUrl ?? null,
          hasCover: track.hasCover || Boolean(assets.coverUrl),
          remote: true,
        };
        await saveRemoteTrack(updated);
        await putTrackMeta(updated);
        setTracks((current) =>
          current.map((item) => (item.id === updated.id ? updated : item))
        );
        summary.uploaded += 1;
      } catch (cause) {
        console.error(cause);
        summary.failed += 1;
      }
    }

    setCloudStatus(summary.failed && !summary.uploaded ? 'error' : 'synced');
    setLastSyncedAt(Date.now());
    if (summary.uploaded) {
      toast.success(
        `${summary.uploaded} ${summary.uploaded === 1 ? 'música enviada' : 'músicas enviadas'} para a nuvem.`
      );
    }
    if (summary.failed) {
      toast.error(`${summary.failed} ${summary.failed === 1 ? 'música falhou' : 'músicas falharam'}.`);
    }
    return summary;
  }, [cloudConfigured, offlineSim, toast]);

  // ------------------------------------------------------------ importação ---

  const importFiles = useCallback(
    async (input: File[], options: ImportOptions = {}): Promise<ImportReport> => {
      const files = input.filter(isAudioFile);
      const report: ImportReport = {
        total: files.length,
        added: 0,
        skipped: 0,
        failed: 0,
        uploaded: 0,
        trackIds: [],
        errors: [],
        warnings: [],
      };

      if (!files.length) return report;

      const addedTracks: Track[] = [];
      const storedLocallyIds: string[] = [];

      for (let index = 0; index < files.length; index += 1) {
        const file = files[index];
        options.onProgress?.({
          current: index + 1,
          total: files.length,
          fileName: file.name,
          phase: 'reading',
        });

        try {
          const key = `${file.name}:${file.size}`;
          if (existingKeys.current.has(key)) {
            report.skipped += 1;
            continue;
          }

          const [tags, duration] = await Promise.all([readAudioTags(file), probeDuration(file)]);
          const parsed = parseFileName(file.name);
          const title = tags.title?.trim() || parsed.title || cleanFileName(file.name);
          const artist =
            tags.artist?.trim() || tags.albumArtist?.trim() || parsed.artist || 'Artista desconhecido';
          const album = tags.album?.trim() || 'Sem álbum';

          let track: Track = {
            id: newId(),
            title,
            artist,
            album,
            year: tags.year,
            duration,
            fileName: file.name,
            fileSize: file.size,
            mime: inferMime(file),
            addedAt: Date.now(),
            hasCover: Boolean(tags.cover),
            remote: false,
            lyrics: tags.lyrics?.trim() || undefined,
          };

          let storedLocally = false;

          if (cloudConfigured && !offlineSim && navigator.onLine) {
            options.onProgress?.({
              current: index + 1,
              total: files.length,
              fileName: file.name,
              phase: 'uploading',
            });

            try {
              const assets = await uploadTrackAssets(track, file, tags.cover ?? null);
              const cloudTrack: Track = {
                ...track,
                audioUrl: assets.audioUrl,
                coverUrl: assets.coverUrl,
                hasCover: Boolean(tags.cover || assets.coverUrl),
                remote: true,
              };
              await saveRemoteTrack(cloudTrack);
              track = cloudTrack;
              report.uploaded += 1;

              options.onProgress?.({
                current: index + 1,
                total: files.length,
                fileName: file.name,
                phase: 'saving',
              });
              await putTrackMeta(track);
            } catch (cloudError) {
              console.error(cloudError);
              report.warnings.push(
                `${file.name}: não foi possível enviar para a nuvem; guardada neste dispositivo.`
              );
              void deleteRemoteTrack(track.id).catch(() => undefined);

              options.onProgress?.({
                current: index + 1,
                total: files.length,
                fileName: file.name,
                phase: 'saving',
              });
              await putTrack(track, file, tags.cover ?? null);
              storedLocally = true;
            }
          } else {
            options.onProgress?.({
              current: index + 1,
              total: files.length,
              fileName: file.name,
              phase: 'saving',
            });
            await putTrack(track, file, tags.cover ?? null);
            storedLocally = true;
          }

          existingKeys.current.add(key);
          addedTracks.push(track);
          if (storedLocally) storedLocallyIds.push(track.id);
          report.added += 1;
          report.trackIds.push(track.id);
        } catch (cause) {
          console.error(cause);
          report.failed += 1;
          report.errors.push(
            `${file.name}: ${cause instanceof Error ? cause.message : 'erro desconhecido'}`
          );
        }
      }

      if (storedLocallyIds.length) {
        setDownloaded((current) => {
          const next = new Set(current);
          storedLocallyIds.forEach((id) => next.add(id));
          return next;
        });
      }

      if (addedTracks.length) {
        setTracks((current) => [...current, ...addedTracks].sort(sortTracks));

        if (options.playlistId) {
          const target = playlistsRef.current.find(
            (playlist) => playlist.id === options.playlistId
          );
          if (target) {
            const fresh = addedTracks
              .map((track) => track.id)
              .filter((id) => !target.trackIds.includes(id));
            if (fresh.length) {
              const updated: Playlist = {
                ...target,
                trackIds: [...target.trackIds, ...fresh],
                updatedAt: Date.now(),
              };
              setPlaylists((current) =>
                current.map((playlist) =>
                  playlist.id === updated.id ? updated : playlist
                )
              );
              void pushPlaylist(updated);
            }
          }
        }
      }

      void refreshStorage();
      options.onProgress?.({
        current: files.length,
        total: files.length,
        fileName: '',
        phase: 'done',
      });
      return report;
    },
    [
      cloudConfigured,
      offlineSim,
      pushPlaylist,
      refreshStorage,
    ]
  );

  // --------------------------------------------------------------- efeitos ---

  useEffect(() => {
    let active = true;
    getAllTracks()
      .then((stored) => {
        if (!active) return;
        setTracks([...stored].sort(sortTracks));
      })
      .catch((cause) => {
        if (!active) return;
        console.error(cause);
        setError(
          'Não foi possível abrir o armazenamento local (IndexedDB). Verifica se o navegador permite dados neste site.'
        );
      })
      .finally(() => {
        if (active) setReady(true);
      });
    void refreshDownloaded();
    return () => {
      active = false;
    };
  }, [refreshDownloaded]);

  useEffect(() => {
    existingKeys.current = new Set(tracks.map((track) => `${track.fileName}:${track.fileSize}`));
  }, [tracks]);

  useEffect(() => {
    if (ready) savePlaylists(playlists);
  }, [playlists, ready]);

  useEffect(() => {
    if (ready) saveLiked(liked);
  }, [liked, ready]);

  useEffect(() => {
    saveSettings({ offlineSim });
  }, [offlineSim]);

  useEffect(() => {
    if (ready) void refreshStorage();
  }, [ready, tracks.length, downloaded.size, refreshStorage]);

  useEffect(() => {
    const updateOnline = () => {
      const nextOnline = navigator.onLine;
      setOnline(nextOnline);
      if (!nextOnline) {
        setCloudStatus('offline');
      } else if (ready && cloudConfigured) {
        void pullCloudRef.current();
      }
    };
    const onPrompt = (event: BeforeInstallPromptEvent) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
      toast.success('VnMusic instalado. Já podes abri-lo no ecrã principal.');
    };
    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    const onDisplayMode = () => setIsInstalled(mediaQuery.matches || isStandalone());

    window.addEventListener('online', updateOnline);
    window.addEventListener('offline', updateOnline);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    mediaQuery.addEventListener('change', onDisplayMode);

    return () => {
      window.removeEventListener('online', updateOnline);
      window.removeEventListener('offline', updateOnline);
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
      mediaQuery.removeEventListener('change', onDisplayMode);
    };
  }, [cloudConfigured, ready, toast]);

  // Sincronização inicial e sempre que a app volta ao primeiro plano.
  useEffect(() => {
    if (!ready || !cloudConfigured) return;
    void pullCloudRef.current();
  }, [ready, cloudConfigured]);

  useEffect(() => {
    if (!cloudConfigured) return undefined;
    const onVisible = () => {
      if (document.visibilityState === 'visible' && ready && navigator.onLine) {
        void pullCloudRef.current();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [cloudConfigured, ready]);

  // Alterações feitas noutros dispositivos (Realtime).
  useEffect(() => {
    if (!cloudConfigured) return undefined;
    return subscribeToRemoteChanges({
      onTrackUpserted: (track) => {
        if (tombstonesRef.current.trackIds.includes(track.id)) return;
        setTracks((current) => {
          const next = current.filter((item) => item.id !== track.id);
          next.push(track);
          return next.sort(sortTracks);
        });
        void putTrackMeta(track).catch((cause) => {
          console.warn('Não foi possível guardar metadados vindos da nuvem:', cause);
        });
      },
      onTrackDeleted: (id) => {
        setTracks((current) => current.filter((track) => track.id !== id));
        setDownloaded((current) => {
          if (!current.has(id)) return current;
          const next = new Set(current);
          next.delete(id);
          return next;
        });
        releaseCoverUrl(id);
        void deleteTracksFromDb([id]);
      },
      onPlaylistUpserted: (playlist) => {
        if (tombstonesRef.current.playlistIds.includes(playlist.id)) return;
        setPlaylists((current) => {
          const existing = current.find((item) => item.id === playlist.id);
          if (existing && existing.updatedAt > playlist.updatedAt) return current;
          const next = current.filter((item) => item.id !== playlist.id);
          next.push(playlist);
          return next.sort(sortPlaylists);
        });
      },
      onPlaylistDeleted: (id) => {
        setPlaylists((current) => current.filter((playlist) => playlist.id !== id));
      },
    });
  }, [cloudConfigured]);

  const promptInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    if (!installPrompt) return 'unavailable';
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      setInstallPrompt(null);
      return choice.outcome;
    } catch {
      setInstallPrompt(null);
      return 'unavailable';
    }
  }, [installPrompt]);

  const effectiveCloudStatus: CloudStatus = !cloudConfigured
    ? 'disabled'
    : isOffline
      ? 'offline'
      : cloudStatus;

  const value = useMemo<LibraryContextValue>(
    () => ({
      tracks,
      tracksById,
      playlists,
      liked,
      likedSet,
      ready,
      error,
      importFiles,
      createPlaylist,
      updatePlaylist,
      deletePlaylist,
      addTracksToPlaylist,
      removeTrackFromPlaylist,
      toggleLike,
      deleteTracks,
      resetLibrary,
      resolveTracks,
      storageInfo,
      refreshStorage,
      offlineSim,
      setOfflineSim,
      isOffline,
      installAvailable: Boolean(installPrompt) && !isInstalled,
      isInstalled,
      promptInstall,
      cloudConfigured,
      cloudStatus: effectiveCloudStatus,
      lastSyncedAt,
      syncNow,
      uploadLocalTracks,
      downloadedSet: downloaded,
      downloadingSet: downloading,
      playlistDownload,
      downloadTrack,
      removeDownload,
      downloadPlaylist,
    }),
    [
      tracks,
      tracksById,
      playlists,
      liked,
      likedSet,
      ready,
      error,
      importFiles,
      createPlaylist,
      updatePlaylist,
      deletePlaylist,
      addTracksToPlaylist,
      removeTrackFromPlaylist,
      toggleLike,
      deleteTracks,
      resetLibrary,
      resolveTracks,
      storageInfo,
      refreshStorage,
      offlineSim,
      isOffline,
      installPrompt,
      isInstalled,
      promptInstall,
      cloudConfigured,
      effectiveCloudStatus,
      lastSyncedAt,
      syncNow,
      uploadLocalTracks,
      downloaded,
      downloading,
      playlistDownload,
      downloadTrack,
      removeDownload,
      downloadPlaylist,
    ]
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}
