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
  ImportProgress,
  ImportReport,
  Playlist,
  PlaylistFormValues,
  StorageInfo,
  Track,
} from '../types';
import { isAudioFile, probeDuration, readAudioTags } from '../lib/audioTags';
import { releaseAllCovers, releaseCoverUrl } from '../lib/covers';
import { clearAll, deleteTracks as deleteTracksFromDb, getAllTracks, putTrack } from '../lib/db';
import { newId } from '../lib/id';
import { cleanFileName, parseFileName } from '../lib/format';
import {
  loadLiked,
  loadPlaylists,
  loadSettings,
  saveLiked,
  savePlaylists,
  saveSettings,
} from '../lib/storage';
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
  const existingKeys = useRef(new Set<string>());

  useEffect(() => {
    let active = true;
    getAllTracks()
      .then((stored) => {
        if (!active) return;
        setTracks(
          [...stored].sort((a, b) => b.addedAt - a.addedAt || a.title.localeCompare(b.title))
        );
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
    return () => {
      active = false;
    };
  }, []);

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

  const refreshStorage = useCallback(async () => {
    if (!navigator.storage?.estimate) return;
    try {
      const estimate = await navigator.storage.estimate();
      setStorageInfo({ usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 });
    } catch {
      // Ignorar — a API pode estar bloqueada em modo privado.
    }
  }, []);

  useEffect(() => {
    if (ready) void refreshStorage();
  }, [ready, tracks.length, refreshStorage]);

  useEffect(() => {
    const updateOnline = () => setOnline(navigator.onLine);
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
  }, [toast]);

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
      return playlist;
    },
    []
  );

  const updatePlaylist = useCallback((id: string, values: PlaylistFormValues) => {
    setPlaylists((current) =>
      current.map((playlist) =>
        playlist.id === id
          ? {
              ...playlist,
              name: values.name.trim() || playlist.name,
              description: values.description.trim(),
              updatedAt: Date.now(),
            }
          : playlist
      )
    );
  }, []);

  const deletePlaylist = useCallback((id: string) => {
    setPlaylists((current) => current.filter((playlist) => playlist.id !== id));
  }, []);

  const addTracksToPlaylist = useCallback(
    (playlistId: string, trackIds: string[]): number => {
      const target = playlists.find((playlist) => playlist.id === playlistId);
      if (!target) return 0;
      const fresh = trackIds.filter((id) => !target.trackIds.includes(id));
      if (!fresh.length) return 0;
      setPlaylists((current) =>
        current.map((playlist) =>
          playlist.id === playlistId
            ? {
                ...playlist,
                trackIds: [...playlist.trackIds, ...fresh],
                updatedAt: Date.now(),
              }
            : playlist
        )
      );
      return fresh.length;
    },
    [playlists]
  );

  const removeTrackFromPlaylist = useCallback((playlistId: string, trackId: string) => {
    setPlaylists((current) =>
      current.map((playlist) =>
        playlist.id === playlistId
          ? {
              ...playlist,
              trackIds: playlist.trackIds.filter((id) => id !== trackId),
              updatedAt: Date.now(),
            }
          : playlist
      )
    );
  }, []);

  const toggleLike = useCallback((trackId: string) => {
    setLiked((current) =>
      current.includes(trackId)
        ? current.filter((id) => id !== trackId)
        : [trackId, ...current]
    );
  }, []);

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
          return kept.length === playlist.trackIds.length
            ? playlist
            : { ...playlist, trackIds: kept, updatedAt: Date.now() };
        })
      );
      setLiked((current) => current.filter((id) => !deleting.has(id)));
      void refreshStorage();
    },
    [refreshStorage]
  );

  const resetLibrary = useCallback(async () => {
    await clearAll();
    releaseAllCovers();
    setTracks([]);
    setLiked([]);
    setPlaylists([]);
    setStorageInfo(null);
    void refreshStorage();
  }, [refreshStorage]);

  const importFiles = useCallback(
    async (input: File[], options: ImportOptions = {}): Promise<ImportReport> => {
      const files = input.filter(isAudioFile);
      const report: ImportReport = {
        total: files.length,
        added: 0,
        skipped: 0,
        failed: 0,
        trackIds: [],
        errors: [],
      };

      if (!files.length) return report;

      const addedTracks: Track[] = [];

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

          const track: Track = {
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
          };

          options.onProgress?.({
            current: index + 1,
            total: files.length,
            fileName: file.name,
            phase: 'saving',
          });

          await putTrack(track, file, tags.cover ?? null);
          existingKeys.current.add(key);
          addedTracks.push(track);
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

      if (addedTracks.length) {
        setTracks((current) =>
          [...current, ...addedTracks].sort(
            (a, b) => b.addedAt - a.addedAt || a.title.localeCompare(b.title)
          )
        );
        if (options.playlistId) {
          const ids = addedTracks.map((track) => track.id);
          setPlaylists((current) =>
            current.map((playlist) => {
              if (playlist.id !== options.playlistId) return playlist;
              const fresh = ids.filter((id) => !playlist.trackIds.includes(id));
              if (!fresh.length) return playlist;
              return {
                ...playlist,
                trackIds: [...playlist.trackIds, ...fresh],
                updatedAt: Date.now(),
              };
            })
          );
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
    [refreshStorage]
  );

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
      isOffline: offlineSim || !online,
      installAvailable: Boolean(installPrompt) && !isInstalled,
      isInstalled,
      promptInstall,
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
      online,
      installPrompt,
      isInstalled,
      promptInstall,
    ]
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}
