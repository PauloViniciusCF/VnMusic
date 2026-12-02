import { ArrowLeft, Info, Search, Settings, Upload, WifiOff, X } from 'lucide-react';
import type { View } from '../../types';
import { useLibrary } from '../../context/LibraryProvider';
import { Brand } from '../ui/Brand';

interface TopBarProps {
  view: View;
  canGoBack: boolean;
  onBack: () => void;
  onNavigate: (view: View) => void;
  onMenu: () => void;
  onOpenImport: () => void;
  onOpenAbout: () => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSearchFocus: () => void;
}

export function TopBar({
  view,
  canGoBack,
  onBack,
  onNavigate,
  onMenu,
  onOpenImport,
  onOpenAbout,
  searchQuery,
  onSearchChange,
  onSearchFocus,
}: TopBarProps) {
  const { isOffline } = useLibrary();

  return (
    <header className="safe-top sticky top-0 z-30 border-b border-white/[0.05] bg-surface-900/80 backdrop-blur-xl">
      <div className="flex items-center gap-2 px-3 py-2.5 sm:px-4 lg:px-6">
        <button
          type="button"
          onClick={onMenu}
          className="icon-btn md:hidden"
          aria-label="Abrir menu"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M3 6h18M3 12h18M3 18h18" strokeLinecap="round" />
          </svg>
        </button>

        <button
          type="button"
          onClick={onBack}
          disabled={!canGoBack}
          className="icon-btn hidden sm:inline-flex"
          aria-label="Voltar"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>

        <div className="mr-1 md:hidden">
          <Brand compact />
        </div>

        <div className="relative hidden w-full max-w-sm sm:block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            onFocus={onSearchFocus}
            placeholder="Procurar músicas, artistas ou playlists…"
            aria-label="Procurar"
            className="input py-2 pl-9 pr-9 text-xs"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-500 transition hover:bg-white/10 hover:text-white"
              aria-label="Limpar pesquisa"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          {isOffline ? (
            <span className="hidden items-center gap-1.5 rounded-full border border-blue-400/25 bg-blue-500/10 px-2.5 py-1 text-[11px] font-medium text-blue-300 md:inline-flex">
              <WifiOff className="h-3 w-3" />
              Offline
            </span>
          ) : null}

          <button
            type="button"
            onClick={() => onNavigate({ type: 'search' })}
            className="icon-btn sm:hidden"
            aria-label="Procurar"
          >
            <Search className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={onOpenImport}
            className="btn btn-primary h-9 px-2.5 text-xs sm:px-4"
          >
            <Upload className="h-4 w-4" />
            <span className="hidden sm:inline">Importar</span>
          </button>

          <button
            type="button"
            onClick={onOpenAbout}
            className="icon-btn"
            aria-label="Sobre o VnMusic"
            title="Sobre o VnMusic"
          >
            <Info className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate({ type: 'settings' })}
            className={`grid h-9 w-9 place-items-center rounded-full border text-xs font-semibold transition ${
              view.type === 'settings'
                ? 'border-blue-400/50 bg-blue-500/15 text-blue-300'
                : 'border-white/10 bg-white/[0.06] text-slate-300 hover:bg-white/[0.12] hover:text-white'
            }`}
            aria-label="Definições"
            title="Definições"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
