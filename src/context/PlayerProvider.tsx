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
import type { RepeatMode, Track } from '../types';
import { getCoverUrl } from '../lib/covers';
import { getAudio as getAudioBlob } from '../lib/db';
import {
  EQ_BANDS,
  EQ_PRESETS,
  EqualizerEngine,
  clampGain,
  loadEqualizerSettings,
  saveEqualizerSettings,
  type EqualizerPresetId,
} from '../lib/equalizer';
import { loadPlayerState, savePlayerState } from '../lib/storage';
import { useLibrary } from './LibraryProvider';
import { useToast } from './ToastProvider';

interface PlayCollectionOptions {
  shuffle?: boolean;
  startIndex?: number;
}

interface PlayerContextValue {
  currentTrack: Track | null;
  queue: Track[];
  upcoming: Track[];
  currentIndex: number;
  isPlaying: boolean;
  isLoading: boolean;
  currentTime: number;
  duration: number;
  progress: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  expanded: boolean;
  eqEnabled: boolean;
  eqGains: number[];
  eqPreset: EqualizerPresetId;
  setExpanded: (value: boolean) => void;
  setEqEnabled: (value: boolean) => void;
  setEqGain: (index: number, value: number) => void;
  setEqPreset: (preset: EqualizerPresetId) => void;
  resetEq: () => void;
  playTrack: (trackId: string, contextIds?: string[]) => void;
  playCollection: (trackIds: string[], options?: PlayCollectionOptions) => void;
  togglePlay: () => void;
  next: () => void;
  previous: () => void;
  seek: (seconds: number) => void;
  jumpTo: (index: number) => void;
  setVolume: (value: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  addToQueue: (trackId: string) => void;
  isCurrent: (trackId: string) => boolean;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

export function usePlayer(): PlayerContextValue {
  const context = useContext(PlayerContext);
  if (!context) throw new Error('usePlayer deve ser usado dentro de PlayerProvider.');
  return context;
}

function shuffleArray<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const { tracks, tracksById, ready, isOffline } = useLibrary();
  const toast = useToast();

  const persisted = useRef(loadPlayerState()).current;
  const persistedEq = useRef(loadEqualizerSettings()).current;

  const [queueIds, setQueueIds] = useState<string[]>(persisted?.queueIds ?? []);
  const [order, setOrder] = useState<string[]>(persisted?.order ?? []);
  const [orderIndex, setOrderIndex] = useState<number>(persisted?.orderIndex ?? -1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(persisted?.position ?? 0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(persisted?.volume ?? 0.8);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(persisted?.shuffle ?? false);
  const [repeat, setRepeat] = useState<RepeatMode>(persisted?.repeat ?? 'off');
  const [expanded, setExpanded] = useState(false);
  const [eqEnabled, setEqEnabledState] = useState(persistedEq.enabled);
  const [eqGains, setEqGainsState] = useState<number[]>(persistedEq.gains);
  const [eqPreset, setEqPresetState] = useState<EqualizerPresetId>(persistedEq.preset);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const loadedIdRef = useRef<string | null>(null);
  const pendingSeekRef = useRef<number | null>(null);
  const loadTokenRef = useRef(0);
  const restoredRef = useRef(false);
  const eqRef = useRef<EqualizerEngine | null>(null);
  const eqEnabledRef = useRef(eqEnabled);
  const eqGainsRef = useRef(eqGains);

  const orderRef = useRef(order);
  const orderIndexRef = useRef(orderIndex);
  const queueIdsRef = useRef(queueIds);
  const repeatRef = useRef(repeat);
  const shuffleRef = useRef(shuffle);
  const volumeRef = useRef(volume);
  const durationRef = useRef(duration);
  const currentTimeRef = useRef(currentTime);
  const currentIdRef = useRef<string | null>(null);
  const endedHandlerRef = useRef<() => void>(() => undefined);

  const getAudio = useCallback(() => {
    if (!audioRef.current) {
      const audio = new Audio();
      audio.preload = 'auto';
      // Necessário antes de definir `src` para que o Web Audio possa ler
      // faixas servidas pelo Cloudinary sem as silenciar por CORS.
      audio.crossOrigin = 'anonymous';
      audio.volume = volumeRef.current;
      audioRef.current = audio;
      eqRef.current = new EqualizerEngine(audio, {
        enabled: eqEnabledRef.current,
        preset: persistedEq.preset,
        gains: eqGainsRef.current,
      });
    }
    return audioRef.current;
  }, [persistedEq.preset]);

  // Cria (ou retoma) o grafo de áudio. Deve correr dentro de um gesto do
  // utilizador para respeitar a política de autoplay dos navegadores.
  const primeEqualizer = useCallback(() => {
    eqRef.current?.ensureGraph();
  }, []);

  const currentId = orderIndex >= 0 ? order[orderIndex] ?? null : null;
  const currentTrack = currentId ? tracksById.get(currentId) ?? null : null;

  // Mantém refs sincronizadas para os handlers do elemento <audio>.
  useEffect(() => {
    orderRef.current = order;
    orderIndexRef.current = orderIndex;
    queueIdsRef.current = queueIds;
    repeatRef.current = repeat;
    shuffleRef.current = shuffle;
    volumeRef.current = volume;
    durationRef.current = duration;
    currentTimeRef.current = currentTime;
    currentIdRef.current = orderIndex >= 0 ? order[orderIndex] ?? null : null;
  }, [order, orderIndex, queueIds, repeat, shuffle, volume, duration, currentTime]);

  // Equalizador: sincroniza estado, motor de áudio e persistência.
  useEffect(() => {
    eqEnabledRef.current = eqEnabled;
    eqRef.current?.setEnabled(eqEnabled);
  }, [eqEnabled]);

  useEffect(() => {
    eqGainsRef.current = eqGains;
    eqRef.current?.setGains(eqGains);
  }, [eqGains]);

  useEffect(() => {
    saveEqualizerSettings({ enabled: eqEnabled, preset: eqPreset, gains: eqGains });
  }, [eqEnabled, eqPreset, eqGains]);

  const loadTrack = useCallback(
    async (id: string, options: { play: boolean; startAt?: number }) => {
      const audio = getAudio();
      const token = ++loadTokenRef.current;
      const track = tracksById.get(id);
      if (!track) {
        setIsPlaying(false);
        return;
      }

      setIsLoading(true);
      try {
        // Prioridade ao ficheiro local (download offline). Se não existir,
        // reproduz por streaming a partir do URL público da nuvem.
        const localBlob = await getAudioBlob(id);
        if (token !== loadTokenRef.current) return;

        let source: string;
        let objectUrl: string | null = null;

        if (localBlob) {
          objectUrl = URL.createObjectURL(localBlob);
          source = objectUrl;
        } else if (track.audioUrl) {
          if (isOffline) {
            toast.error(
              'Esta música não está disponível offline. Usa o botão "Baixar" quando tiveres internet.'
            );
            setIsPlaying(false);
            return;
          }
          source = track.audioUrl;
        } else {
          toast.error('Esta música já não está disponível neste dispositivo.');
          setIsPlaying(false);
          return;
        }

        if (objectUrlRef.current) {
          URL.revokeObjectURL(objectUrlRef.current);
        }
        objectUrlRef.current = objectUrl;
        loadedIdRef.current = id;

        const startAt = Math.max(0, options.startAt ?? 0);
        pendingSeekRef.current = startAt;
        audio.src = source;
        audio.load();
        setCurrentTime(startAt);
        setDuration(track.duration || 0);

        if (options.play) {
          primeEqualizer();
          try {
            await audio.play();
          } catch (cause) {
            console.warn('Reprodução bloqueada:', cause);
            setIsPlaying(false);
          }
        }
      } catch (cause) {
        console.error(cause);
        if (token === loadTokenRef.current) {
          toast.error('Não foi possível carregar esta música.');
          setIsPlaying(false);
        }
      } finally {
        if (token === loadTokenRef.current) setIsLoading(false);
      }
    },
    [getAudio, isOffline, primeEqualizer, toast, tracksById]
  );

  // Restaura a última sessão (faixa pausada, na posição guardada).
  useEffect(() => {
    if (!ready || restoredRef.current) return;
    restoredRef.current = true;
    if (!persisted) return;

    const validOrder = persisted.order.filter((id) => tracksById.has(id));
    if (!validOrder.length) return;

    const preferred =
      persisted.trackId && validOrder.includes(persisted.trackId)
        ? persisted.trackId
        : validOrder[Math.min(Math.max(persisted.orderIndex, 0), validOrder.length - 1)];
    const index = Math.max(0, validOrder.indexOf(preferred));

    setQueueIds(persisted.queueIds.filter((id) => tracksById.has(id)));
    setOrder(validOrder);
    setOrderIndex(index);
    setDuration(tracksById.get(preferred)?.duration ?? 0);
    setCurrentTime(persisted.position);
    void loadTrack(preferred, { play: false, startAt: persisted.position });
  }, [ready, persisted, tracksById, loadTrack]);

  // Eventos do elemento áudio.
  useEffect(() => {
    const audio = getAudio();

    const onTimeUpdate = () => setCurrentTime(audio.currentTime);
    const onDurationChange = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const onLoadedMetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
      if (pendingSeekRef.current !== null) {
        const target = Math.min(
          pendingSeekRef.current,
          Number.isFinite(audio.duration) ? audio.duration : pendingSeekRef.current
        );
        if (target > 0) {
          try {
            audio.currentTime = target;
          } catch {
            // Ignorar — alguns formatos não permitem seek imediato.
          }
        }
        pendingSeekRef.current = null;
      }
    };
    const onPlay = () => {
      setIsPlaying(true);
      eqRef.current?.resume();
    };
    const onPause = () => {
      setIsPlaying(false);
      currentTimeRef.current = audio.currentTime;
    };
    const onEnded = () => endedHandlerRef.current();
    const onError = () => {
      if (loadedIdRef.current) setIsPlaying(false);
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('durationchange', onDurationChange);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('durationchange', onDurationChange);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };
  }, [getAudio]);

  const playTrack = useCallback(
    (trackId: string, contextIds?: string[]) => {
      if (!tracksById.has(trackId)) return;
      const audio = getAudio();
      primeEqualizer();

      if (loadedIdRef.current === trackId && currentIdRef.current === trackId) {
        if (audio.paused) {
          void audio.play().catch(() => setIsPlaying(false));
        } else {
          audio.pause();
        }
        return;
      }

      let context = (contextIds && contextIds.length ? contextIds : tracks.map((track) => track.id)).filter(
        (id) => tracksById.has(id)
      );
      if (!context.includes(trackId)) context = [trackId, ...context];

      const others = context.filter((id) => id !== trackId);
      const nextOrder = shuffleRef.current ? [trackId, ...shuffleArray(others)] : context;

      setQueueIds(context);
      setOrder(nextOrder);
      setOrderIndex(Math.max(0, nextOrder.indexOf(trackId)));
      void loadTrack(trackId, { play: true });
    },
    [getAudio, loadTrack, primeEqualizer, tracks, tracksById]
  );

  const playCollection = useCallback(
    (trackIds: string[], options: PlayCollectionOptions = {}) => {
      const available = trackIds.filter((id) => tracksById.has(id));
      if (!available.length) return;
      primeEqualizer();

      const shouldShuffle = options.shuffle ?? shuffleRef.current;
      if (options.shuffle) setShuffle(true);

      if (shouldShuffle) {
        const nextOrder = shuffleArray(available);
        setQueueIds(available);
        setOrder(nextOrder);
        setOrderIndex(0);
        void loadTrack(nextOrder[0], { play: true });
        return;
      }

      const start = Math.min(Math.max(options.startIndex ?? 0, 0), available.length - 1);
      setQueueIds(available);
      setOrder(available);
      setOrderIndex(start);
      void loadTrack(available[start], { play: true });
    },
    [loadTrack, primeEqualizer, tracksById]
  );

  const togglePlay = useCallback(() => {
    const audio = getAudio();
    primeEqualizer();
    const activeId = currentIdRef.current;

    if (!activeId) {
      if (tracks.length) playCollection(tracks.map((track) => track.id));
      return;
    }

    if (loadedIdRef.current !== activeId) {
      void loadTrack(activeId, { play: true, startAt: currentTimeRef.current });
      return;
    }

    if (audio.paused) {
      void audio.play().catch(() => {
        toast.error('O navegador bloqueou a reprodução. Tenta novamente.');
        setIsPlaying(false);
      });
    } else {
      audio.pause();
    }
  }, [getAudio, loadTrack, playCollection, primeEqualizer, toast, tracks]);

  const next = useCallback(() => {
    primeEqualizer();
    const ord = orderRef.current;
    if (!ord.length) return;
    const index = orderIndexRef.current;

    if (index + 1 < ord.length) {
      setOrderIndex(index + 1);
      void loadTrack(ord[index + 1], { play: true });
      return;
    }

    if (repeatRef.current === 'all') {
      setOrderIndex(0);
      void loadTrack(ord[0], { play: true });
      return;
    }

    const audio = getAudio();
    audio.pause();
    if (Number.isFinite(audio.duration)) setCurrentTime(audio.duration);
  }, [getAudio, loadTrack, primeEqualizer]);

  const previous = useCallback(() => {
    primeEqualizer();
    const audio = getAudio();
    if (audio.currentTime > 3) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }

    const ord = orderRef.current;
    if (!ord.length) return;
    const index = orderIndexRef.current;

    if (index > 0) {
      setOrderIndex(index - 1);
      void loadTrack(ord[index - 1], { play: true });
      return;
    }

    if (repeatRef.current === 'all') {
      setOrderIndex(ord.length - 1);
      void loadTrack(ord[ord.length - 1], { play: true });
      return;
    }

    audio.currentTime = 0;
    setCurrentTime(0);
  }, [getAudio, loadTrack, primeEqualizer]);

  const handleEnded = useCallback(() => {
    const ord = orderRef.current;
    const index = orderIndexRef.current;
    if (!ord.length || index < 0) return;

    if (repeatRef.current === 'one') {
      const audio = getAudio();
      primeEqualizer();
      audio.currentTime = 0;
      void audio.play().catch(() => setIsPlaying(false));
      return;
    }

    if (index + 1 < ord.length) {
      setOrderIndex(index + 1);
      void loadTrack(ord[index + 1], { play: true });
      return;
    }

    if (repeatRef.current === 'all') {
      setOrderIndex(0);
      void loadTrack(ord[0], { play: true });
      return;
    }

    setIsPlaying(false);
    setCurrentTime(durationRef.current);
  }, [getAudio, loadTrack, primeEqualizer]);

  useEffect(() => {
    endedHandlerRef.current = handleEnded;
  }, [handleEnded]);

  const seek = useCallback(
    (seconds: number) => {
      const audio = getAudio();
      if (!loadedIdRef.current) return;
      const mediaDuration = Number.isFinite(audio.duration) ? audio.duration : durationRef.current;
      const target = Math.min(Math.max(seconds, 0), mediaDuration || seconds);
      if (!Number.isFinite(target)) return;
      try {
        audio.currentTime = target;
        setCurrentTime(target);
      } catch {
        // Ignorar seeks impossíveis.
      }
    },
    [getAudio]
  );

  const setVolume = useCallback(
    (value: number) => {
      const clamped = Math.min(1, Math.max(0, value));
      setVolumeState(clamped);
      volumeRef.current = clamped;
      const audio = getAudio();
      audio.volume = clamped;
      audio.muted = false;
      setMuted(false);
    },
    [getAudio]
  );

  const toggleMute = useCallback(() => {
    const audio = getAudio();
    const nextMuted = !audio.muted;
    audio.muted = nextMuted;
    setMuted(nextMuted);
  }, [getAudio]);

  const setEqEnabled = useCallback((value: boolean) => {
    setEqEnabledState(value);
    eqEnabledRef.current = value;
    eqRef.current?.setEnabled(value);
  }, []);

  const setEqGain = useCallback((index: number, value: number) => {
    if (index < 0 || index >= EQ_BANDS.length) return;
    setEqGainsState((current) => {
      const next = [...current];
      next[index] = clampGain(value);
      eqGainsRef.current = next;
      eqRef.current?.setGains(next);
      return next;
    });
    setEqPresetState('custom');
    // Arrastar um slider liga automaticamente o equalizador.
    if (!eqEnabledRef.current) {
      eqEnabledRef.current = true;
      setEqEnabledState(true);
      eqRef.current?.setEnabled(true);
    }
  }, []);

  const setEqPreset = useCallback((preset: EqualizerPresetId) => {
    if (preset === 'custom') {
      setEqPresetState('custom');
      return;
    }
    const found = EQ_PRESETS.find((entry) => entry.id === preset);
    if (!found) return;

    const gains = [...found.gains];
    setEqGainsState(gains);
    eqGainsRef.current = gains;
    eqRef.current?.setGains(gains);
    setEqPresetState(preset);

    const enabled = preset !== 'flat';
    setEqEnabledState(enabled);
    eqEnabledRef.current = enabled;
    eqRef.current?.setEnabled(enabled);
  }, []);

  const resetEq = useCallback(() => {
    setEqPreset('flat');
  }, [setEqPreset]);

  const toggleShuffle = useCallback(() => {
    const nextValue = !shuffleRef.current;
    setShuffle(nextValue);
    const activeId = currentIdRef.current;
    const currentQueue = queueIdsRef.current;
    if (!activeId || !currentQueue.length) return;

    if (nextValue) {
      const rest = currentQueue.filter((id) => id !== activeId);
      const nextOrder = [activeId, ...shuffleArray(rest)];
      setOrder(nextOrder);
      setOrderIndex(0);
    } else {
      const nextOrder = [...currentQueue];
      setOrder(nextOrder);
      setOrderIndex(Math.max(0, nextOrder.indexOf(activeId)));
    }
  }, []);

  const cycleRepeat = useCallback(() => {
    setRepeat((current) => (current === 'off' ? 'all' : current === 'all' ? 'one' : 'off'));
  }, []);

  const addToQueue = useCallback(
    (trackId: string) => {
      if (!tracksById.has(trackId)) return;
      if (orderRef.current.includes(trackId)) {
        toast.info('Esta música já está na fila.');
        return;
      }
      if (!orderRef.current.length) {
        playCollection([trackId]);
        return;
      }
      setOrder((current) => [...current, trackId]);
      setQueueIds((current) =>
        current.includes(trackId) ? current : [...current, trackId]
      );
      toast.success('Adicionada à fila de reprodução.');
    },
    [playCollection, toast, tracksById]
  );

  const jumpTo = useCallback(
    (index: number) => {
      primeEqualizer();
      const ord = orderRef.current;
      if (index < 0 || index >= ord.length) return;
      setOrderIndex(index);
      void loadTrack(ord[index], { play: true });
    },
    [loadTrack, primeEqualizer]
  );

  const isCurrent = useCallback((trackId: string) => currentId === trackId, [currentId]);

  // Remove referências a músicas apagadas da biblioteca.
  useEffect(() => {
    if (!ready || !order.length) return;
    if (order.every((id) => tracksById.has(id))) return;

    const validOrder = order.filter((id) => tracksById.has(id));
    const wasCurrent = currentIdRef.current;
    setOrder(validOrder);
    setQueueIds((current) => current.filter((id) => tracksById.has(id)));

    if (!validOrder.length) {
      setOrderIndex(-1);
      setCurrentTime(0);
      setDuration(0);
      loadedIdRef.current = null;
      setIsPlaying(false);
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
      }
      return;
    }

    if (wasCurrent && !tracksById.has(wasCurrent)) {
      const targetIndex = Math.min(orderIndexRef.current, validOrder.length - 1);
      setOrderIndex(targetIndex);
      setIsPlaying(false);
      void loadTrack(validOrder[targetIndex], { play: false });
      return;
    }

    const activeId = currentIdRef.current;
    setOrderIndex(activeId ? Math.max(0, validOrder.indexOf(activeId)) : -1);
  }, [ready, order, tracksById, loadTrack]);

  // Media Session: metadados e controlos no ecrã de bloqueio.
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    const session = navigator.mediaSession;

    if (!currentTrack) {
      session.metadata = null;
      return;
    }

    const applyMetadata = (artworkUrl?: string | null) => {
      try {
        session.metadata = new MediaMetadata({
          title: currentTrack.title,
          artist: currentTrack.artist,
          album: currentTrack.album === 'Sem álbum' ? undefined : currentTrack.album,
          artwork: artworkUrl
            ? [{ src: artworkUrl, sizes: '512x512', type: 'image/jpeg' }]
            : [],
        });
      } catch {
        // Sem suporte a MediaMetadata.
      }
    };

    applyMetadata(currentTrack.coverUrl ?? null);
    let active = true;
    if (currentTrack.hasCover || currentTrack.coverUrl) {
      void getCoverUrl(currentTrack.id).then((url) => {
        if (active && (url || currentTrack.coverUrl)) {
          applyMetadata(url ?? currentTrack.coverUrl ?? null);
        }
      });
    }

    return () => {
      active = false;
    };
  }, [currentTrack]);

  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    const session = navigator.mediaSession;
    const setHandler = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
      try {
        session.setActionHandler(action, handler);
      } catch {
        // Ação não suportada neste navegador.
      }
    };

    setHandler('play', () => togglePlay());
    setHandler('pause', () => getAudio().pause());
    setHandler('previoustrack', () => previous());
    setHandler('nexttrack', () => next());
    setHandler('seekto', (details) => {
      if (typeof details.seekTime === 'number') seek(details.seekTime);
    });

    return () => {
      setHandler('play', null);
      setHandler('pause', null);
      setHandler('previoustrack', null);
      setHandler('nexttrack', null);
      setHandler('seekto', null);
    };
  }, [getAudio, next, previous, seek, togglePlay]);

  useEffect(() => {
    if (!('mediaSession' in navigator) || !('setPositionState' in navigator.mediaSession)) return;
    if (!duration || !Number.isFinite(duration)) return;
    try {
      navigator.mediaSession.setPositionState({
        duration,
        playbackRate: 1,
        position: Math.min(currentTime, duration),
      });
    } catch {
      // Ignorar estados inválidos.
    }
  }, [currentTime, duration]);

  // Persistência periódica do estado do leitor.
  useEffect(() => {
    if (!ready) return;

    const save = () => {
      savePlayerState({
        trackId: currentIdRef.current,
        queueIds: queueIdsRef.current,
        order: orderRef.current,
        orderIndex: orderIndexRef.current,
        position: audioRef.current ? audioRef.current.currentTime : currentTimeRef.current,
        volume: volumeRef.current,
        shuffle: shuffleRef.current,
        repeat: repeatRef.current,
      });
    };

    save();
    const interval = window.setInterval(save, 5000);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') save();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', save);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', save);
      save();
    };
  }, [ready]);

  // Atalhos de teclado globais.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]') ||
          target.isContentEditable)
      ) {
        return;
      }

      switch (event.key) {
        case ' ':
          event.preventDefault();
          togglePlay();
          break;
        case 'ArrowRight':
          if (event.shiftKey) {
            event.preventDefault();
            next();
          } else {
            event.preventDefault();
            seek(currentTimeRef.current + 5);
          }
          break;
        case 'ArrowLeft':
          if (event.shiftKey) {
            event.preventDefault();
            previous();
          } else {
            event.preventDefault();
            seek(currentTimeRef.current - 5);
          }
          break;
        case 'm':
        case 'M':
          toggleMute();
          break;
        case 's':
        case 'S':
          toggleShuffle();
          break;
        case 'r':
        case 'R':
          cycleRepeat();
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cycleRepeat, next, previous, seek, toggleMute, togglePlay, toggleShuffle]);

  const queue = useMemo(
    () =>
      order
        .map((id) => tracksById.get(id))
        .filter((track): track is Track => Boolean(track)),
    [order, tracksById]
  );
  const upcoming = useMemo(
    () => queue.slice(orderIndex + 1),
    [queue, orderIndex]
  );

  const value = useMemo<PlayerContextValue>(
    () => ({
      currentTrack,
      queue,
      upcoming,
      currentIndex: orderIndex,
      isPlaying,
      isLoading,
      currentTime,
      duration: duration || currentTrack?.duration || 0,
      progress:
        duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0,
      volume,
      muted,
      shuffle,
      repeat,
      expanded,
      eqEnabled,
      eqGains,
      eqPreset,
      setExpanded,
      setEqEnabled,
      setEqGain,
      setEqPreset,
      resetEq,
      playTrack,
      playCollection,
      togglePlay,
      next,
      previous,
      seek,
      jumpTo,
      setVolume,
      toggleMute,
      toggleShuffle,
      cycleRepeat,
      addToQueue,
      isCurrent,
    }),
    [
      currentTrack,
      queue,
      upcoming,
      orderIndex,
      isPlaying,
      isLoading,
      currentTime,
      duration,
      volume,
      muted,
      shuffle,
      repeat,
      expanded,
      eqEnabled,
      eqGains,
      eqPreset,
      setEqEnabled,
      setEqGain,
      setEqPreset,
      resetEq,
      playTrack,
      playCollection,
      togglePlay,
      next,
      previous,
      seek,
      jumpTo,
      setVolume,
      toggleMute,
      toggleShuffle,
      cycleRepeat,
      addToQueue,
      isCurrent,
    ]
  );

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}
