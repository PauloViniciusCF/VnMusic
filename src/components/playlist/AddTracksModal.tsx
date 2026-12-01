import { useEffect, useMemo, useState } from 'react';
import { Check, ListMusic, Plus, Search } from 'lucide-react';
import type { Playlist } from '../../types';
import { useLibrary } from '../../context/LibraryProvider';
import { useToast } from '../../context/ToastProvider';
import { formatTime } from '../../lib/format';
import { Cover } from '../ui/Cover';
import { Modal } from '../ui/Modal';

interface AddTracksModalProps {
  open: boolean;
  playlist: Playlist | null;
  onClose: () => void;
}

export function AddTracksModal({ open, playlist, onClose }: AddTracksModalProps) {
  const { tracks, addTracksToPlaylist } = useLibrary();
  const toast = useToast();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) {
      setSelected(new Set());
      setQuery('');
    }
  }, [open, playlist?.id]);

  const candidates = useMemo(() => {
    if (!playlist) return [];
    const normalized = query.trim().toLowerCase();
    return tracks.filter((track) => {
      if (playlist.trackIds.includes(track.id)) return false;
      if (!normalized) return true;
      return `${track.title} ${track.artist} ${track.album}`.toLowerCase().includes(normalized);
    });
  }, [tracks, playlist, query]);

  if (!playlist) return null;

  const toggle = (trackId: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(trackId)) next.delete(trackId);
      else next.add(trackId);
      return next;
    });
  };

  const toggleAll = () => {
    if (selected.size === candidates.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(candidates.map((track) => track.id)));
    }
  };

  const handleAdd = () => {
    const added = addTracksToPlaylist(playlist.id, [...selected]);
    if (added) {
      toast.success(
        `${added} ${added === 1 ? 'música adicionada' : 'músicas adicionadas'} à playlist.`
      );
    } else {
      toast.info('Nenhuma música nova para adicionar.');
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Adicionar músicas"
      description={`Escolhe músicas da biblioteca para "${playlist.name}".`}
      icon={
        <div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-500/15 text-blue-400">
          <ListMusic className="h-5 w-5" />
        </div>
      }
      size="md"
      footer={
        <>
          <span className="mr-auto text-xs text-slate-500">
            {selected.size} {selected.size === 1 ? 'selecionada' : 'selecionadas'}
          </span>
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleAdd}
            disabled={selected.size === 0}
          >
            <Plus className="h-4 w-4" />
            Adicionar
          </button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filtrar a biblioteca…"
            className="input py-2 pl-9 text-xs"
            aria-label="Filtrar músicas da biblioteca"
          />
        </div>

        {candidates.length ? (
          <>
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] text-slate-500">
                {candidates.length} {candidates.length === 1 ? 'disponível' : 'disponíveis'}
              </span>
              <button
                type="button"
                onClick={toggleAll}
                className="text-[11px] font-semibold text-blue-400 hover:text-blue-300"
              >
                {selected.size === candidates.length ? 'Limpar seleção' : 'Selecionar tudo'}
              </button>
            </div>
            <ul className="max-h-[46vh] space-y-0.5 overflow-y-auto">
              {candidates.map((track) => {
                const isSelected = selected.has(track.id);
                return (
                  <li key={track.id}>
                    <button
                      type="button"
                      onClick={() => toggle(track.id)}
                      className={`flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left transition ${
                        isSelected ? 'bg-blue-500/10' : 'hover:bg-white/[0.05]'
                      }`}
                    >
                      <span
                        className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border transition ${
                          isSelected
                            ? 'border-blue-400 bg-blue-500 text-white'
                            : 'border-white/15 text-transparent'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" strokeWidth={3} />
                      </span>
                      <Cover track={track} className="h-9 w-9" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-slate-100">
                          {track.title}
                        </span>
                        <span className="block truncate text-xs text-slate-500">{track.artist}</span>
                      </span>
                      <span className="text-xs tabular-nums text-slate-500">
                        {formatTime(track.duration)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <p className="py-8 text-center text-sm text-slate-500">
            {tracks.length
              ? 'Todas as músicas da biblioteca já estão nesta playlist.'
              : 'A biblioteca está vazia. Importa músicas primeiro.'}
          </p>
        )}
      </div>
    </Modal>
  );
}
