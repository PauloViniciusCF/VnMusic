import { useEffect, useMemo, useRef, useState } from 'react';
import { Mic2 } from 'lucide-react';
import type { Track } from '../../types';
import { useLibrary } from '../../context/LibraryProvider';
import { readAudioTags } from '../../lib/audioTags';
import { getAudio } from '../../lib/db';
import { formatTime } from '../../lib/format';
import {
  fetchLyricsFromLrclib,
  findActiveLine,
  getCachedLyrics,
  parseLyrics,
  setCachedLyrics,
} from '../../lib/lyrics';

interface LyricsCardProps {
  track: Track;
  currentTime: number;
  onSeek: (seconds: number) => void;
}

type LyricsStatus = 'idle' | 'loading' | 'ready' | 'empty' | 'error';

const FETCH_TIMEOUT = 9000;
const MANUAL_SCROLL_PAUSE = 4000;

export function LyricsCard({ track, currentTime, onSeek }: LyricsCardProps) {
  const { isOffline } = useLibrary();
  const [loadedLyrics, setLoadedLyrics] = useState<string | null>(null);
  const [status, setStatus] = useState<LyricsStatus>('idle');
  const [retry, setRetry] = useState(0);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const manualScrollUntilRef = useRef(0);
  const retryTrackRef = useRef(track.id);

  const retryCount = retryTrackRef.current === track.id ? retry : 0;

  const embeddedParsed = useMemo(() => parseLyrics(track.lyrics), [track.lyrics]);
  const remoteParsed = useMemo(() => parseLyrics(loadedLyrics), [loadedLyrics]);
  const parsed = embeddedParsed ?? remoteParsed;

  const activeIndex = useMemo(
    () => (parsed?.synced ? findActiveLine(parsed.lines, currentTime) : -1),
    [parsed, currentTime]
  );

  // Reinicia o estado visual ao mudar de música.
  useEffect(() => {
    setLoadedLyrics(null);
    setStatus('idle');
    scrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    if (retryTrackRef.current !== track.id) {
      retryTrackRef.current = track.id;
      setRetry(0);
    }
  }, [track.id]);

  // Fonte da letra: tags embutidas → cache local → tags do ficheiro local → LRCLIB.
  useEffect(() => {
    if (embeddedParsed) {
      setStatus('ready');
      return undefined;
    }

    let cancelled = false;
    let timedOut = false;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, FETCH_TIMEOUT);

    const load = async () => {
      const cached = retryCount === 0 ? getCachedLyrics(track.id) : undefined;
      if (cached !== undefined) {
        setLoadedLyrics(cached);
        setStatus(cached ? 'ready' : 'empty');
        return;
      }

      setStatus('loading');

      // Ficheiro guardado localmente pode conter a letra nas tags (USLT/SYLT).
      if (retryCount === 0) {
        try {
          const blob = await getAudio(track.id);
          if (cancelled) return;
          if (blob) {
            const tags = await readAudioTags(blob);
            if (cancelled) return;
            const embedded = tags.lyrics?.trim();
            if (embedded) {
              setCachedLyrics(track.id, embedded);
              setLoadedLyrics(embedded);
              setStatus('ready');
              return;
            }
          }
        } catch (cause) {
          console.warn('Não foi possível ler a letra do ficheiro local:', cause);
        }
      }

      if (isOffline || !navigator.onLine) {
        setStatus('empty');
        return;
      }

      try {
        const result = await fetchLyricsFromLrclib(
          { title: track.title, artist: track.artist },
          controller.signal
        );
        if (cancelled) return;
        const raw = result?.syncedLyrics ?? result?.plainLyrics ?? null;
        setCachedLyrics(track.id, raw);
        setLoadedLyrics(raw);
        setStatus(raw ? 'ready' : 'empty');
      } catch (error) {
        if (cancelled) return;
        if (controller.signal.aborted && !timedOut) return;
        console.warn('Não foi possível obter a letra no LRCLIB:', error);
        setStatus('error');
      } finally {
        window.clearTimeout(timeout);
      }
    };

    void load();

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [track.id, track.title, track.artist, embeddedParsed, isOffline, retryCount]);

  // Mantém a frase ativa centrada no cartão (scroll suave).
  useEffect(() => {
    if (!parsed?.synced || activeIndex < 0) return;
    if (Date.now() < manualScrollUntilRef.current) return;

    const container = scrollRef.current;
    const line = lineRefs.current[activeIndex];
    if (!container || !line) return;

    const target = line.offsetTop - container.clientHeight / 2 + line.offsetHeight / 2;
    container.scrollTo({ top: Math.max(0, target), behavior: 'smooth' });
  }, [activeIndex, parsed]);

  // Pausa o auto-scroll durante alguns segundos se o utilizador mexer na letra.
  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return undefined;

    const pause = () => {
      manualScrollUntilRef.current = Date.now() + MANUAL_SCROLL_PAUSE;
    };
    container.addEventListener('wheel', pause, { passive: true });
    container.addEventListener('touchstart', pause, { passive: true });
    container.addEventListener('pointerdown', pause);

    return () => {
      container.removeEventListener('wheel', pause);
      container.removeEventListener('touchstart', pause);
      container.removeEventListener('pointerdown', pause);
    };
  }, [parsed?.synced]);

  const view: LyricsStatus = embeddedParsed
    ? 'ready'
    : status === 'idle'
      ? 'loading'
      : status;

  return (
    <section
      aria-label="Letra da música"
      className="mt-6 rounded-2xl border border-white/[0.08] bg-white/10 p-4 backdrop-blur-md"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="label flex items-center gap-1.5">
          <Mic2 className="h-3.5 w-3.5" />
          Letra
        </h2>
        {parsed?.synced ? (
          <span className="chip border-blue-400/20 bg-blue-500/10 text-blue-200">
            Sincronizada
          </span>
        ) : null}
      </div>

      <div className="mt-2">
        {view === 'loading' ? (
          <div className="space-y-2.5 py-3" aria-label="A procurar letra">
            <div className="h-3.5 w-4/5 animate-pulse rounded-full bg-white/10" />
            <div className="h-3.5 w-3/5 animate-pulse rounded-full bg-white/10" />
            <div className="h-3.5 w-2/3 animate-pulse rounded-full bg-white/10" />
          </div>
        ) : null}

        {view === 'empty' || view === 'error' ? (
          <div className="py-6 text-center">
            <p className="text-xs text-slate-500">Letra não disponível.</p>
            {isOffline ? (
              <p className="mt-1 text-[11px] text-slate-600">
                Será procurada quando voltares a estar online.
              </p>
            ) : (
              <button
                type="button"
                onClick={() => {
                  retryTrackRef.current = track.id;
                  setRetry((value) => value + 1);
                }}
                className="mt-2 text-[11px] font-medium text-blue-300 transition hover:text-blue-200"
              >
                Tentar novamente
              </button>
            )}
          </div>
        ) : null}

        {view === 'ready' && parsed?.synced ? (
          <div
            ref={scrollRef}
            tabIndex={0}
            aria-label="Letra sincronizada"
            className="scroll-fade no-scrollbar relative max-h-[280px] overflow-y-auto rounded-xl px-1 pb-24 pt-24 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/50"
          >
            {parsed.lines.map((line, index) => {
              const active = index === activeIndex;
              return (
                <button
                  key={`${line.time}-${index}`}
                  ref={(node) => {
                    lineRefs.current[index] = node;
                  }}
                  type="button"
                  onClick={() => onSeek(line.time)}
                  aria-current={active ? 'true' : undefined}
                  title={`Ir para ${formatTime(line.time)}`}
                  className={`block w-full rounded-lg px-2 py-1.5 text-left transition-all duration-300 ${
                    active
                      ? 'text-[17px] font-semibold leading-snug text-white drop-shadow-[0_0_14px_rgba(147,197,253,0.35)]'
                      : 'text-[15px] leading-snug text-white/40 hover:text-white/70'
                  }`}
                >
                  {line.text}
                </button>
              );
            })}
          </div>
        ) : null}

        {view === 'ready' && parsed && !parsed.synced ? (
          <div className="no-scrollbar max-h-[280px] overflow-y-auto rounded-xl px-1">
            <p className="whitespace-pre-line text-sm leading-relaxed text-white/60">
              {parsed.plain}
            </p>
          </div>
        ) : null}
      </div>
    </section>
  );
}
