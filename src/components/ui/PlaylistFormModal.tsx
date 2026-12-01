import { useEffect, useState, type FormEvent } from 'react';
import { ListMusic, Plus, Loader2 } from 'lucide-react';
import { useLibrary } from '../../context/LibraryProvider';
import { useToast } from '../../context/ToastProvider';
import type { Playlist, PlaylistFormValues } from '../../types';
import { toneClass } from '../../lib/theme';
import { Modal } from './Modal';

interface PlaylistFormModalProps {
  open: boolean;
  onClose: () => void;
  playlist?: Playlist | null;
  onCreated?: (playlist: Playlist) => void;
}

export function PlaylistFormModal({ open, onClose, playlist, onCreated }: PlaylistFormModalProps) {
  const { createPlaylist, updatePlaylist } = useLibrary();
  const toast = useToast();
  const [values, setValues] = useState<PlaylistFormValues>({ name: '', description: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setValues({
      name: playlist?.name ?? '',
      description: playlist?.description ?? '',
    });
    setSaving(false);
  }, [open, playlist]);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const name = values.name.trim();
    if (!name) return;

    setSaving(true);
    if (playlist) {
      updatePlaylist(playlist.id, { name, description: values.description });
      toast.success('Playlist atualizada.');
      onClose();
    } else {
      const created = createPlaylist(name, values.description);
      toast.success(`Playlist "${created.name}" criada.`);
      onCreated?.(created);
      onClose();
    }
    setSaving(false);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={playlist ? 'Editar detalhes' : 'Criar playlist'}
      description={
        playlist
          ? 'Atualiza o nome e a descrição da playlist.'
          : 'Dá um nome à tua nova playlist. Podes adicionar músicas a seguir.'
      }
      icon={
        <div
          className={`grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br ${
            playlist ? toneClass(playlist.tone) : 'from-blue-600 to-cyan-400'
          }`}
        >
          {playlist ? <ListMusic className="h-5 w-5 text-white" /> : <Plus className="h-5 w-5 text-white" />}
        </div>
      }
      footer={
        <>
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="submit"
            form="playlist-form"
            className="btn btn-primary"
            disabled={!values.name.trim() || saving}
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {playlist ? 'Guardar alterações' : 'Criar playlist'}
          </button>
        </>
      }
    >
      <form id="playlist-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="playlist-name" className="mb-1.5 block text-xs font-semibold text-slate-300">
            Nome
          </label>
          <input
            id="playlist-name"
            className="input"
            value={values.name}
            onChange={(event) => setValues((current) => ({ ...current, name: event.target.value }))}
            placeholder="As minhas favoritas"
            maxLength={80}
            autoFocus
          />
        </div>
        <div>
          <label
            htmlFor="playlist-description"
            className="mb-1.5 block text-xs font-semibold text-slate-300"
          >
            Descrição <span className="font-normal text-slate-500">(opcional)</span>
          </label>
          <textarea
            id="playlist-description"
            className="input min-h-[84px] resize-none"
            value={values.description}
            onChange={(event) =>
              setValues((current) => ({ ...current, description: event.target.value }))
            }
            placeholder="Uma coleção para ouvir sem parar."
            maxLength={280}
          />
        </div>
      </form>
    </Modal>
  );
}
