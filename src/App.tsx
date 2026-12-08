import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, WifiOff } from 'lucide-react';
import type { View } from './types';
import { useLibrary } from './context/LibraryProvider';
import { TopBar } from './components/layout/TopBar';
import { Sidebar } from './components/layout/Sidebar';
import { MobileNav } from './components/layout/MobileNav';
import { RightPanel } from './components/layout/RightPanel';
import { PlayerBar } from './components/player/PlayerBar';
import { NowPlaying } from './components/player/NowPlaying';
import { HomeView } from './components/views/HomeView';
import { SearchView } from './components/views/SearchView';
import { LibraryView } from './components/views/LibraryView';
import { PlaylistView } from './components/views/PlaylistView';
import { LikedView } from './components/views/LikedView';
import { SettingsView } from './components/views/SettingsView';
import { ImportDialog } from './components/import/ImportDialog';
import { PlaylistFormModal } from './components/ui/PlaylistFormModal';
import { AboutModal } from './components/ui/AboutModal';

interface NavState {
  view: View;
  history: View[];
}

function viewsEqual(a: View, b: View): boolean {
  if (a.type !== b.type) return false;
  if (a.type === 'playlist' && b.type === 'playlist') return a.id === b.id;
  return true;
}

function initialView(): View {
  if (typeof window === 'undefined') return { type: 'home' };
  const requested = new URLSearchParams(window.location.search).get('view');
  switch (requested) {
    case 'library':
    case 'search':
    case 'settings':
      return { type: requested };
    default:
      return { type: 'home' };
  }
}

export default function App() {
  const [nav, setNav] = useState<NavState>(() => ({ view: initialView(), history: [] }));
  const [searchQuery, setSearchQuery] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [importState, setImportState] = useState<{ open: boolean; playlistId?: string }>({
    open: false,
  });
  const [playlistFormOpen, setPlaylistFormOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [eqFocusToken, setEqFocusToken] = useState(0);
  const scrollRef = useRef<HTMLElement>(null);
  const { isOffline, offlineSim, setOfflineSim, error } = useLibrary();

  const navigate = useCallback((next: View) => {
    setNav((current) => {
      if (viewsEqual(current.view, next)) return current;
      return {
        view: next,
        history: [...current.history, current.view].slice(-30),
      };
    });
    setSidebarOpen(false);
  }, []);

  const goBack = useCallback(() => {
    setNav((current) => {
      if (!current.history.length) return current;
      return {
        view: current.history[current.history.length - 1],
        history: current.history.slice(0, -1),
      };
    });
  }, []);

  const openImport = useCallback((playlistId?: string) => {
    setImportState({ open: true, playlistId });
  }, []);

  const openImportGlobal = useCallback(() => openImport(), [openImport]);

  const closeImport = useCallback(() => setImportState({ open: false }), []);

  const handleSearchChange = useCallback(
    (value: string) => {
      setSearchQuery(value);
      if (!value.trim()) return;
      setNav((current) => {
        if (current.view.type === 'search') return current;
        return {
          view: { type: 'search' },
          history: [...current.history, current.view].slice(-30),
        };
      });
    },
    []
  );

  const handleSearchFocus = useCallback(() => {
    setNav((current) => {
      if (current.view.type === 'search') return current;
      return {
        view: { type: 'search' },
        history: [...current.history, current.view].slice(-30),
      };
    });
  }, []);

  const openEqualizer = useCallback(() => {
    navigate({ type: 'settings' });
    setEqFocusToken((token) => token + 1);
  }, [navigate]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [nav.view]);

  // Depois de navegar para as definições, centra o cartão do equalizador.
  useEffect(() => {
    if (!eqFocusToken) return undefined;
    const frame = window.requestAnimationFrame(() => {
      const container = scrollRef.current;
      const target = document.getElementById('equalizador');
      if (!container || !target) return;
      const offset = target.getBoundingClientRect().top - container.getBoundingClientRect().top;
      container.scrollTo({
        top: Math.max(0, container.scrollTop + offset - 16),
        behavior: 'smooth',
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [eqFocusToken]);

  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [sidebarOpen]);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-surface-950 text-slate-100">
      <div className="flex min-h-0 flex-1 gap-2 p-0 sm:p-2 sm:pb-0">
        <Sidebar
          view={nav.view}
          onNavigate={navigate}
          onCreatePlaylist={() => setPlaylistFormOpen(true)}
          onOpenImport={openImportGlobal}
        />

        <main
          ref={scrollRef}
          className="relative min-w-0 flex-1 overflow-y-auto overflow-x-hidden border-white/[0.05] bg-surface-900/40 sm:rounded-2xl sm:border"
        >
          <TopBar
            view={nav.view}
            canGoBack={nav.history.length > 0}
            onBack={goBack}
            onNavigate={navigate}
            onMenu={() => setSidebarOpen(true)}
            onOpenImport={openImportGlobal}
            onOpenAbout={() => setAboutOpen(true)}
            searchQuery={searchQuery}
            onSearchChange={handleSearchChange}
            onSearchFocus={handleSearchFocus}
          />

          {error ? (
            <div className="mx-3 mt-3 flex items-start gap-2 rounded-xl border border-red-400/20 bg-red-500/[0.07] px-3 py-2.5 text-xs text-red-200 sm:mx-4">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <p className="leading-relaxed">{error}</p>
            </div>
          ) : null}

          {isOffline ? (
            <div className="mx-3 mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-blue-400/20 bg-blue-500/[0.07] px-3 py-2.5 text-xs text-blue-200 sm:mx-4">
              <WifiOff className="h-4 w-4 shrink-0 text-blue-400" />
              <p className="min-w-0 flex-1 leading-relaxed">
                {offlineSim
                  ? 'Modo offline simulado. A biblioteca local e a reprodução continuam funcionais.'
                  : 'Estás sem ligação à internet. As tuas músicas guardadas continuam disponíveis.'}
              </p>
              {offlineSim ? (
                <button
                  type="button"
                  onClick={() => setOfflineSim(false)}
                  className="rounded-full border border-blue-400/30 px-2.5 py-1 text-[11px] font-semibold text-blue-200 transition hover:bg-blue-400/10"
                >
                  Terminar simulação
                </button>
              ) : null}
            </div>
          ) : null}

          <div className="px-3 pb-10 pt-4 sm:px-4 lg:px-6 lg:pb-12 lg:pt-5">
            {nav.view.type === 'home' ? (
              <HomeView onNavigate={navigate} onOpenImport={openImportGlobal} />
            ) : null}

            {nav.view.type === 'search' ? (
              <SearchView
                query={searchQuery}
                onQueryChange={setSearchQuery}
                onNavigate={navigate}
                onOpenImport={openImportGlobal}
              />
            ) : null}

            {nav.view.type === 'library' ? (
              <LibraryView
                onNavigate={navigate}
                onOpenImport={openImportGlobal}
                onCreatePlaylist={() => setPlaylistFormOpen(true)}
              />
            ) : null}

            {nav.view.type === 'liked' ? <LikedView onNavigate={navigate} /> : null}

            {nav.view.type === 'playlist' ? (
              <PlaylistView
                key={nav.view.id}
                playlistId={nav.view.id}
                onNavigate={navigate}
                onOpenImport={openImport}
              />
            ) : null}

            {nav.view.type === 'settings' ? <SettingsView /> : null}
          </div>
        </main>

        <RightPanel />
      </div>

      <PlayerBar />
      <MobileNav view={nav.view} onNavigate={navigate} />

      <NowPlaying onOpenEqualizer={openEqualizer} />
      <ImportDialog
        open={importState.open}
        onClose={closeImport}
        initialPlaylistId={importState.playlistId}
      />
      <PlaylistFormModal
        open={playlistFormOpen}
        onClose={() => setPlaylistFormOpen(false)}
        onCreated={(created) => navigate({ type: 'playlist', id: created.id })}
      />
      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />

      {sidebarOpen ? (
        <div className="fixed inset-0 z-[60] md:hidden">
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm animate-fade-in"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <div className="absolute inset-y-0 left-0 w-[88vw] max-w-[330px] animate-slide-in bg-surface-950/95 p-2 shadow-panel">
            <Sidebar
              view={nav.view}
              onNavigate={navigate}
              onCreatePlaylist={() => {
                setSidebarOpen(false);
                setPlaylistFormOpen(true);
              }}
              onOpenImport={() => {
                setSidebarOpen(false);
                openImport();
              }}
              onClose={() => setSidebarOpen(false)}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
