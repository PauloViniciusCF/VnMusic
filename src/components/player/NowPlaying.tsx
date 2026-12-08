import { useEffect } from 'react';
import {
  ChevronDown,
  Heart,
  Music2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useLibrary } from '../../context/LibraryProvider';
import { usePlayer } from '../../context/PlayerProvider';
import { useToast } from '../../context/ToastProvider';
import { formatTime } from '../../lib/format';
import { Cover } from '../ui/Cover';
import { Eq } from '../ui/Eq';
import { Slider } from '../ui/Slider';
import { ProgressBar } from './ProgressBar';
import { LyricsCard } from './LyricsCard';

export function NowPlaying({ onOpenEqualizer }: { onOpenEqualizer?: () => void }) {
  const {
    currentTrack,
    upcoming,
    currentIndex,
    isPlaying,
    expanded,
    setExpanded,
    togglePlay,
    next,
    previous,
    jumpTo,
    volume,
    muted,
    setVolume,
    toggleMute,
    shuffle,
    toggleShuffle,
    repeat,
    cycleRepeat,
    currentTime,
    duration,
    seek,
  } = usePlayer();
  const { likedSet, toggleLike } = useLibrary();
  const toast = useToast();

  useEffect(() => {
    if (!expanded) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExpanded(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [expanded, setExpanded]);

  if (!expanded) return null;

  const liked = currentTrack ? likedSet.has(currentTrack.id) : false;
  const VolumeIcon = muted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Leitor em ecrã inteiro"
      className="fixed inset-0 z-[65] flex h-dvh animate-fade-in flex-col now-playing-glow"
    >
      <header className="safe-top flex shrink-0 items-center justify-between px-4 py-3">
        <button
          type="button"
          onClick={() => setExpanded(false)}
          className="icon-btn text-slate-300"
          aria-label="Fechar leitor"
        >
          <ChevronDown className="h-5 w-5" />
        </button>
        <div className="text-center">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
            A reproduzir
          </p>
          <p className="text-xs font-medium text-slate-300">VnMusic</p>
        </div>
        <div className="h-9 w-9" />
      </header>

      <div className="flex-1 overflow-y-auto px-6 pb-[max(env(safe-area-inset-bottom),1.5rem)]">
        <div className="mx-auto flex w-full max-w-md flex-col">
          {currentTrack ? (
            <>
              <div className="relative mx-auto mt-2 w-full max-w-[340px] sm:max-w-[380px]">
                <div className="absolute -inset-4 rounded-[2rem] bg-blue-500/10 blur-2xl" aria-hidden />
                <Cover
                  track={currentTrack}
                  className="relative aspect-square w-full shadow-[0_30px_80px_-24px_rgba(0,0,0,0.9)]"
                  rounded="rounded-2xl"
                  iconClassName="h-20 w-20"
                />
              </div>

              <div className="mt-7 flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <h1 className="text-balance text-2xl font-bold leading-tight text-white">
                    {currentTrack.title}
                  </h1>
                  <p className="mt-1 text-base text-slate-400">{currentTrack.artist}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    toggleLike(currentTrack.id);
                    toast.success(
                      liked ? 'Removida das curtidas.' : 'Adicionada às músicas curtidas.'
                    );
                  }}
                  className={`icon-btn mt-0.5 shrink-0 ${
                    liked ? 'text-blue-400' : 'text-slate-400'
                  }`}
                  aria-label={liked ? 'Remover das curtidas' : 'Adicionar às curtidas'}
                >
                  <Heart className="h-5 w-5" fill={liked ? 'currentColor' : 'none'} />
                </button>
              </div>

              <div className="mt-5">
                <ProgressBar />
              </div>

              <div className="mt-4 flex items-center justify-between px-1">
                <button
                  type="button"
                  onClick={toggleShuffle}
                  className={`icon-btn h-10 w-10 ${shuffle ? 'text-blue-400' : 'text-slate-400'}`}
                  aria-label={shuffle ? 'Desativar aleatório' : 'Ativar aleatório'}
                >
                  <Shuffle className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={previous}
                  className="icon-btn h-12 w-12 text-slate-200"
                  aria-label="Música anterior"
                >
                  <SkipBack className="h-7 w-7" fill="currentColor" />
                </button>
                <button
                  type="button"
                  onClick={togglePlay}
                  className="grid h-16 w-16 place-items-center rounded-full bg-blue-500 text-white shadow-glow transition hover:scale-105 hover:bg-blue-400 active:scale-95"
                  aria-label={isPlaying ? 'Pausar' : 'Reproduzir'}
                >
                  {isPlaying ? (
                    <Pause className="h-7 w-7" fill="currentColor" />
                  ) : (
                    <Play className="ml-1 h-7 w-7" fill="currentColor" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={next}
                  className="icon-btn h-12 w-12 text-slate-200"
                  aria-label="Música seguinte"
                >
                  <SkipForward className="h-7 w-7" fill="currentColor" />
                </button>
                <button
                  type="button"
                  onClick={cycleRepeat}
                  className={`icon-btn h-10 w-10 ${
                    repeat !== 'off' ? 'text-blue-400' : 'text-slate-400'
                  }`}
                  aria-label={
                    repeat === 'one'
                      ? 'Repetir esta música'
                      : repeat === 'all'
                        ? 'Repetir tudo'
                        : 'Ativar repetição'
                  }
                >
                  {repeat === 'one' ? (
                    <Repeat1 className="h-5 w-5" />
                  ) : (
                    <Repeat className="h-5 w-5" />
                  )}
                </button>
              </div>

              <div className="mt-5 flex items-center gap-3">
                <button
                  type="button"
                  onClick={toggleMute}
                  className="icon-btn h-8 w-8 text-slate-400"
                  aria-label={muted ? 'Ativar som' : 'Silenciar'}
                >
                  <VolumeIcon className="h-4 w-4" />
                </button>
                <Slider
                  value={muted ? 0 : volume}
                  max={1}
                  step={0.01}
                  onChange={setVolume}
                  ariaLabel="Volume"
                  className="flex-1"
                />
                <span className="w-10 text-right text-[11px] tabular-nums text-slate-500">
                  {Math.round((muted ? 0 : volume) * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setExpanded(false);
                    onOpenEqualizer?.();
                  }}
                  className="icon-btn h-8 w-8 text-slate-400"
                  aria-label="Abrir equalizador"
                  title="Equalizador"
                >
                  <SlidersHorizontal className="h-4 w-4" />
                </button>
              </div>

              <LyricsCard track={currentTrack} currentTime={currentTime} onSeek={seek} />

              {upcoming.length > 0 ? (
                <section className="mt-8 border-t border-white/[0.06] pt-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-white">A seguir</h2>
                    <span className="text-xs text-slate-500">{upcoming.length} na fila</span>
                  </div>
                  <ul className="space-y-1">
                    {upcoming.slice(0, 8).map((track, position) => (
                      <li key={`${track.id}-${position}`}>
                        <button
                          type="button"
                          onClick={() => jumpTo(currentIndex + 1 + position)}
                          className="flex w-full items-center gap-3 rounded-lg px-1.5 py-1.5 text-left transition hover:bg-white/[0.06]"
                        >
                          <Cover track={track} className="h-10 w-10" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-slate-100">
                              {track.title}
                            </p>
                            <p className="truncate text-xs text-slate-400">{track.artist}</p>
                          </div>
                          <span className="text-xs tabular-nums text-slate-500">
                            {formatTime(track.duration)}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : (
                <p className="mt-8 border-t border-white/[0.06] pt-5 text-center text-xs text-slate-500">
                  Fim da fila — {formatTime(currentTime)} de {formatTime(duration)}
                </p>
              )}
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center py-24 text-center">
              <div className="grid h-24 w-24 place-items-center rounded-3xl bg-white/[0.04]">
                <Music2 className="h-10 w-10 text-slate-600" />
              </div>
              <h1 className="mt-5 text-xl font-semibold text-white">Nada em reprodução</h1>
              <p className="mt-2 max-w-xs text-sm text-slate-400">
                Escolhe uma música na biblioteca para começares a ouvir.
              </p>
            </div>
          )}
          {currentTrack && isPlaying ? (
            <div className="sr-only" aria-live="polite">
              <Eq playing />
              A reproduzir {currentTrack.title}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
