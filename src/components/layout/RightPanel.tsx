import { Expand, ListMusic, Music2, Play } from 'lucide-react';
import { usePlayer } from '../../context/PlayerProvider';
import { formatTime } from '../../lib/format';
import { Cover } from '../ui/Cover';
import { Eq } from '../ui/Eq';

export function RightPanel() {
  const {
    currentTrack,
    currentIndex,
    upcoming,
    isPlaying,
    togglePlay,
    jumpTo,
    setExpanded,
  } = usePlayer();

  return (
    <aside className="hidden w-[300px] shrink-0 flex-col xl:flex">
      <div className="panel flex min-h-0 flex-1 flex-col overflow-hidden">
        <header className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3.5">
          <h2 className="text-sm font-semibold text-white">A tocar</h2>
          <span className="chip">Fila · {upcoming.length}</span>
        </header>

        {currentTrack ? (
          <>
            <div className="p-4">
              <button
                type="button"
                onClick={() => setExpanded(true)}
                className="group relative block w-full overflow-hidden rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/70"
                aria-label="Abrir leitor em ecrã inteiro"
              >
                <Cover
                  track={currentTrack}
                  className="aspect-square w-full"
                  rounded="rounded-xl"
                  iconClassName="h-16 w-16"
                />
                <span className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition group-hover:opacity-100">
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-blue-500 text-white shadow-glow-sm">
                    {isPlaying ? (
                      <Eq playing={isPlaying} />
                    ) : (
                      <Play className="ml-0.5 h-5 w-5" fill="currentColor" />
                    )}
                  </span>
                </span>
              </button>

              <div className="mt-4 flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base font-semibold text-white">{currentTrack.title}</p>
                  <p className="truncate text-sm text-slate-400">{currentTrack.artist}</p>
                  <p className="mt-0.5 truncate text-xs text-slate-500">
                    {currentTrack.album !== 'Sem álbum' ? currentTrack.album : 'VnMusic'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setExpanded(true)}
                  className="icon-btn h-8 w-8 shrink-0"
                  aria-label="Expandir leitor"
                >
                  <Expand className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={togglePlay}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-blue-500 py-2 text-sm font-semibold text-white transition hover:bg-blue-400"
              >
                {isPlaying ? (
                  <>
                    <Eq playing={isPlaying} />
                    A reproduzir
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" fill="currentColor" />
                    Reproduzir
                  </>
                )}
              </button>
            </div>

            <div className="flex min-h-0 flex-1 flex-col border-t border-white/[0.06]">
              <div className="flex items-center justify-between px-4 py-3">
                <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
                  A seguir
                </h3>
                <span className="text-[11px] text-slate-500">{upcoming.length}</span>
              </div>
              {upcoming.length ? (
                <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 pb-3">
                  {upcoming.map((track, position) => (
                    <li key={`${track.id}-${position}`}>
                      <button
                        type="button"
                        onClick={() => jumpTo(currentIndex + 1 + position)}
                        className="group flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left transition hover:bg-white/[0.06]"
                      >
                        <span className="w-3 shrink-0 text-center text-[11px] tabular-nums text-slate-600 group-hover:hidden">
                          {position + 1}
                        </span>
                        <Play
                          className="hidden h-3.5 w-3.5 shrink-0 text-white group-hover:block"
                          fill="currentColor"
                        />
                        <Cover track={track} className="h-9 w-9" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-slate-100">{track.title}</p>
                          <p className="truncate text-[11px] text-slate-500">{track.artist}</p>
                        </div>
                        <span className="text-[11px] tabular-nums text-slate-600">
                          {formatTime(track.duration)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center px-6 pb-6 text-center">
                  <ListMusic className="mb-2 h-7 w-7 text-slate-600" />
                  <p className="text-xs text-slate-500">Nada a seguir. A fila está vazia.</p>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <div className="grid h-20 w-20 place-items-center rounded-2xl bg-gradient-to-br from-blue-600/20 to-cyan-500/10">
              <Music2 className="h-9 w-9 text-blue-400/70" />
            </div>
            <h3 className="mt-4 text-sm font-semibold text-white">O teu leitor está pronto</h3>
            <p className="mt-1.5 max-w-[200px] text-xs leading-relaxed text-slate-500">
              Reproduz uma música e esta área mostra a faixa e a fila.
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}
