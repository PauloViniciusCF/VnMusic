import {
  Heart,
  ListMusic,
  Loader2,
  Maximize2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useLibrary } from '../../context/LibraryProvider';
import { usePlayer } from '../../context/PlayerProvider';
import { useToast } from '../../context/ToastProvider';
import { Cover } from '../ui/Cover';
import { Slider } from '../ui/Slider';
import { ProgressBar } from './ProgressBar';

export function PlayerBar() {
  const {
    currentTrack,
    isPlaying,
    isLoading,
    togglePlay,
    next,
    previous,
    volume,
    muted,
    setVolume,
    toggleMute,
    shuffle,
    toggleShuffle,
    repeat,
    cycleRepeat,
    setExpanded,
    progress,
  } = usePlayer();
  const { likedSet, toggleLike } = useLibrary();
  const toast = useToast();

  const liked = currentTrack ? likedSet.has(currentTrack.id) : false;
  const VolumeIcon = muted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;

  const handleLike = () => {
    if (!currentTrack) return;
    toggleLike(currentTrack.id);
    toast.success(liked ? 'Removida das curtidas.' : 'Adicionada às músicas curtidas.');
  };

  return (
    <div className="relative z-30 shrink-0 border-t border-white/[0.06] bg-surface-950/95 backdrop-blur-xl">
      {/* Progresso fino exclusivo do mobile */}
      <div className="absolute inset-x-0 top-0 h-0.5 bg-white/10 md:hidden">
        <div
          className="h-full bg-gradient-to-r from-blue-500 to-cyan-400 transition-[width] duration-200"
          style={{ width: `${progress * 100}%` }}
        />
      </div>

      <div className="flex h-[68px] items-center gap-3 px-3 md:h-[88px] md:gap-4 md:px-4 lg:px-6">
        {/* Informação da faixa */}
        <div className="flex min-w-0 flex-1 items-center gap-3 md:w-[24%] md:flex-none lg:w-[27%]">
          {currentTrack ? (
            <>
              <button
                type="button"
                onClick={() => setExpanded(true)}
                className="group relative shrink-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/70"
                aria-label="Abrir o leitor em ecrã inteiro"
              >
                <Cover track={currentTrack} className="h-11 w-11 md:h-14 md:w-14" />
                <span className="absolute inset-0 hidden items-center justify-center rounded-md bg-black/45 opacity-0 transition group-hover:opacity-100 md:flex">
                  <Maximize2 className="h-4 w-4 text-white" />
                </span>
              </button>
              <button
                type="button"
                onClick={() => setExpanded(true)}
                className="min-w-0 flex-1 text-left focus-visible:outline-none"
                aria-label="Ver detalhes da música"
              >
                <p className="truncate text-sm font-semibold text-white">
                  {currentTrack.title}
                </p>
                <p className="truncate text-xs text-slate-400">{currentTrack.artist}</p>
              </button>
              <button
                type="button"
                onClick={handleLike}
                className={`icon-btn hidden shrink-0 lg:inline-flex ${
                  liked ? 'text-blue-400' : ''
                }`}
                aria-label={liked ? 'Remover das curtidas' : 'Adicionar às curtidas'}
              >
                <Heart className="h-4 w-4" fill={liked ? 'currentColor' : 'none'} />
              </button>
            </>
          ) : (
            <>
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-md bg-white/[0.05] text-slate-500 md:h-14 md:w-14">
                <ListMusic className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-300">Nada em reprodução</p>
                <p className="truncate text-xs text-slate-500">Escolhe uma música da biblioteca</p>
              </div>
            </>
          )}
        </div>

        {/* Controlos desktop */}
        <div className="hidden flex-1 flex-col items-center gap-2 md:flex">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleShuffle}
              className={`icon-btn h-8 w-8 ${shuffle ? 'text-blue-400' : ''}`}
              aria-label={shuffle ? 'Desativar aleatório' : 'Ativar aleatório'}
              title="Aleatório (S)"
            >
              <Shuffle className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={previous}
              className="icon-btn h-9 w-9 text-slate-300"
              aria-label="Música anterior"
              title="Anterior"
            >
              <SkipBack className="h-5 w-5" fill="currentColor" />
            </button>
            <button
              type="button"
              onClick={togglePlay}
              disabled={isLoading && !currentTrack}
              className="mx-1 grid h-10 w-10 place-items-center rounded-full bg-blue-500 text-white shadow-glow-sm transition hover:scale-105 hover:bg-blue-400 active:scale-95 disabled:opacity-60"
              aria-label={isPlaying ? 'Pausar' : 'Reproduzir'}
            >
              {isLoading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : isPlaying ? (
                <Pause className="h-5 w-5" fill="currentColor" />
              ) : (
                <Play className="ml-0.5 h-5 w-5" fill="currentColor" />
              )}
            </button>
            <button
              type="button"
              onClick={next}
              className="icon-btn h-9 w-9 text-slate-300"
              aria-label="Música seguinte"
              title="Seguinte"
            >
              <SkipForward className="h-5 w-5" fill="currentColor" />
            </button>
            <button
              type="button"
              onClick={cycleRepeat}
              className={`icon-btn h-8 w-8 ${repeat !== 'off' ? 'text-blue-400' : ''}`}
              aria-label={
                repeat === 'one'
                  ? 'Repetir esta música'
                  : repeat === 'all'
                    ? 'Repetir tudo'
                    : 'Ativar repetição'
              }
              title={
                repeat === 'off'
                  ? 'Repetição desativada'
                  : repeat === 'all'
                    ? 'Repetir tudo'
                    : 'Repetir esta música'
              }
            >
              {repeat === 'one' ? <Repeat1 className="h-4 w-4" /> : <Repeat className="h-4 w-4" />}
            </button>
          </div>
          <ProgressBar className="max-w-[560px]" compact />
        </div>

        {/* Controlos mobile */}
        <div className="flex shrink-0 items-center gap-0.5 md:hidden">
          <button
            type="button"
            onClick={previous}
            className="icon-btn h-8 w-8 text-slate-300"
            aria-label="Música anterior"
          >
            <SkipBack className="h-5 w-5" fill="currentColor" />
          </button>
          <button
            type="button"
            onClick={togglePlay}
            className="grid h-10 w-10 place-items-center rounded-full bg-blue-500 text-white shadow-glow-sm transition active:scale-95"
            aria-label={isPlaying ? 'Pausar' : 'Reproduzir'}
          >
            {isLoading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : isPlaying ? (
              <Pause className="h-5 w-5" fill="currentColor" />
            ) : (
              <Play className="ml-0.5 h-5 w-5" fill="currentColor" />
            )}
          </button>
          <button
            type="button"
            onClick={next}
            className="icon-btn h-8 w-8 text-slate-300"
            aria-label="Música seguinte"
          >
            <SkipForward className="h-5 w-5" fill="currentColor" />
          </button>
        </div>

        {/* Volume e ecrã inteiro desktop */}
        <div className="hidden items-center justify-end gap-2 md:flex md:w-[24%] lg:w-[27%]">
          <button
            type="button"
            onClick={toggleMute}
            className="icon-btn h-8 w-8 text-slate-400"
            aria-label={muted ? 'Ativar som' : 'Silenciar'}
            title="Silenciar (M)"
          >
            <VolumeIcon className="h-4 w-4" />
          </button>
          <div className="w-24 xl:w-32">
            <Slider
              value={muted ? 0 : volume}
              max={1}
              step={0.01}
              onChange={setVolume}
              ariaLabel="Volume"
            />
          </div>
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="icon-btn h-8 w-8 text-slate-400"
            aria-label="Abrir o leitor em ecrã inteiro"
            title="Ecrã inteiro"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
