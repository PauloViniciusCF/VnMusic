import {
  Download,
  Heart,
  Home,
  Library,
  Plus,
  Search,
  Settings,
  Upload,
  CheckCircle2,
  X,
} from 'lucide-react';
import type { View } from '../../types';
import { useLibrary } from '../../context/LibraryProvider';
import { Brand } from '../ui/Brand';
import { PlaylistCover } from '../ui/Cover';

interface SidebarProps {
  view: View;
  onNavigate: (view: View) => void;
  onCreatePlaylist: () => void;
  onOpenImport: () => void;
  onClose?: () => void;
}

export function Sidebar({
  view,
  onNavigate,
  onCreatePlaylist,
  onOpenImport,
  onClose,
}: SidebarProps) {
  const {
    playlists,
    liked,
    tracks,
    resolveTracks,
    installAvailable,
    isInstalled,
    promptInstall,
  } = useLibrary();

  const go = (next: View) => {
    onNavigate(next);
    onClose?.();
  };

  const handleInstall = async () => {
    const outcome = await promptInstall();
    if (outcome === 'unavailable') go({ type: 'settings' });
  };

  return (
    <aside
      className={`flex h-full w-[248px] shrink-0 flex-col gap-2 xl:w-[264px] ${
        onClose ? '' : 'hidden md:flex'
      }`}
      aria-label="Barra lateral"
    >
      <div className="panel px-3 pb-3 pt-4">
        <div className="flex items-center justify-between px-1">
          <button
            type="button"
            onClick={() => go({ type: 'home' })}
            className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/70"
            aria-label="VnMusic — início"
          >
            <Brand />
          </button>
          {onClose ? (
            <button type="button" onClick={onClose} className="icon-btn" aria-label="Fechar menu">
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        <nav className="mt-4 space-y-1" aria-label="Navegação principal">
          <button
            type="button"
            onClick={() => go({ type: 'home' })}
            className={`nav-item ${view.type === 'home' ? 'nav-item-active' : ''}`}
            aria-current={view.type === 'home' ? 'page' : undefined}
          >
            <Home className="h-[18px] w-[18px]" />
            Início
          </button>
          <button
            type="button"
            onClick={() => go({ type: 'search' })}
            className={`nav-item ${view.type === 'search' ? 'nav-item-active' : ''}`}
            aria-current={view.type === 'search' ? 'page' : undefined}
          >
            <Search className="h-[18px] w-[18px]" />
            Procurar
          </button>
        </nav>
      </div>

      <div className="panel flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 pb-1 pt-4">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
            <Library className="h-3.5 w-3.5" />A tua biblioteca
          </h2>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={onOpenImport}
              className="icon-btn h-7 w-7"
              aria-label="Importar músicas"
              title="Importar músicas"
            >
              <Upload className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onCreatePlaylist}
              className="icon-btn h-7 w-7"
              aria-label="Criar playlist"
              title="Criar playlist"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
          <button
            type="button"
            onClick={() => go({ type: 'library' })}
            className={`flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left transition hover:bg-white/[0.05] ${
              view.type === 'library' ? 'bg-white/[0.07]' : ''
            }`}
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-gradient-to-br from-surface-700 to-surface-800">
              <Library className="h-4 w-4 text-blue-400" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-slate-100">Todas as músicas</span>
              <span className="block text-[11px] text-slate-500">
                {tracks.length} {tracks.length === 1 ? 'música' : 'músicas'}
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => go({ type: 'liked' })}
            className={`flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left transition hover:bg-white/[0.05] ${
              view.type === 'liked' ? 'bg-white/[0.07]' : ''
            }`}
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-gradient-to-br from-blue-600 via-blue-500 to-cyan-400">
              <Heart className="h-4 w-4 text-white" fill="currentColor" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-slate-100">Músicas curtidas</span>
              <span className="block text-[11px] text-slate-500">
                {liked.length} {liked.length === 1 ? 'música' : 'músicas'}
              </span>
            </span>
          </button>

          <div className="mb-1 mt-4 flex items-center justify-between px-2">
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
              Playlists
            </span>
            <span className="text-[10px] text-slate-600">{playlists.length}</span>
          </div>

          {playlists.length === 0 ? (
            <div className="mx-1 mt-1 rounded-xl border border-dashed border-white/10 px-3 py-3 text-center">
              <p className="text-[11px] leading-relaxed text-slate-500">
                Ainda não tens playlists.
              </p>
              <button
                type="button"
                onClick={onCreatePlaylist}
                className="mt-1.5 text-[11px] font-semibold text-blue-400 hover:text-blue-300"
              >
                + Criar playlist
              </button>
            </div>
          ) : (
            <ul className="space-y-0.5">
              {playlists.map((playlist) => {
                const playlistTracks = resolveTracks(playlist.trackIds);
                const active = view.type === 'playlist' && view.id === playlist.id;
                return (
                  <li key={playlist.id}>
                    <button
                      type="button"
                      onClick={() => go({ type: 'playlist', id: playlist.id })}
                      className={`flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left transition hover:bg-white/[0.05] ${
                        active ? 'bg-white/[0.07]' : ''
                      }`}
                    >
                      <PlaylistCover
                        tracks={playlistTracks}
                        tone={playlist.tone}
                        className="h-10 w-10 shrink-0"
                        iconClassName="h-4 w-4"
                      />
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block truncate text-sm ${
                            active ? 'font-semibold text-white' : 'font-medium text-slate-200'
                          }`}
                        >
                          {playlist.name}
                        </span>
                        <span className="block truncate text-[11px] text-slate-500">
                          Playlist · {playlist.trackIds.length}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="space-y-2 border-t border-white/[0.06] p-3">
          {!isInstalled ? (
            <div className="relative overflow-hidden rounded-xl border border-blue-400/20 bg-gradient-to-br from-blue-600/20 via-surface-800/60 to-cyan-500/10 p-3">
              <div className="flex items-center gap-2">
                <Download className="h-4 w-4 shrink-0 text-blue-400" />
                <p className="text-xs font-semibold text-white">
                  {installAvailable ? 'Instala o VnMusic' : 'Instala no ecrã principal'}
                </p>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                {installAvailable
                  ? 'Acede à biblioteca e às playlists diretamente do ecrã principal.'
                  : 'Adiciona ao ecrã principal para uma experiência de app.'}
              </p>
              <button
                type="button"
                onClick={handleInstall}
                className="mt-2.5 w-full rounded-lg bg-blue-500 py-1.5 text-[11px] font-semibold text-white transition hover:bg-blue-400"
              >
                {installAvailable ? 'Instalar aplicação' : 'Como instalar'}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.03] px-3 py-2">
              <CheckCircle2 className="h-4 w-4 text-blue-400" />
              <span className="text-[11px] font-medium text-slate-300">Aplicação instalada</span>
            </div>
          )}

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => go({ type: 'settings' })}
              className={`nav-item !w-auto !px-2.5 !py-1.5 text-xs ${
                view.type === 'settings' ? 'nav-item-active' : ''
              }`}
            >
              <Settings className="h-3.5 w-3.5" />
              Definições
            </button>
            <span className="pr-1 text-[10px] text-slate-600">100% local</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
