import { useEffect, useRef, useState, type DragEvent } from 'react';
import {
  CheckCircle2,
  CloudUpload,
  FileAudio,
  ListMusic,
  Loader2,
  UploadCloud,
  X,
} from 'lucide-react';
import type { ImportProgress, ImportReport } from '../../types';
import { useLibrary } from '../../context/LibraryProvider';
import { useToast } from '../../context/ToastProvider';
import { isAudioFile } from '../../lib/audioTags';
import { formatBytes } from '../../lib/format';
import { Modal } from '../ui/Modal';

interface ImportDialogProps {
  open: boolean;
  onClose: () => void;
  initialPlaylistId?: string;
}

const PHASE_LABEL: Record<ImportProgress['phase'], string> = {
  reading: 'A ler metadados…',
  uploading: 'A enviar para a nuvem…',
  saving: 'A guardar…',
  done: 'Concluído',
};

export function ImportDialog({ open, onClose, initialPlaylistId }: ImportDialogProps) {
  const { playlists, importFiles, cloudConfigured, isOffline } = useLibrary();
  const useCloud = cloudConfigured && !isOffline;
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<ImportProgress | null>(null);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [targetId, setTargetId] = useState('');

  useEffect(() => {
    if (!open) return;
    setFiles([]);
    setDragging(false);
    setProgress(null);
    setReport(null);
    setTargetId(initialPlaylistId ?? '');
  }, [open, initialPlaylistId]);

  const addFiles = (incoming: FileList | File[]) => {
    const list = Array.from(incoming).filter(isAudioFile);
    if (!list.length) {
      toast.error('Nenhum ficheiro de áudio válido foi selecionado.');
      return;
    }
    setReport(null);
    setFiles((current) => {
      const map = new Map(current.map((file) => [`${file.name}:${file.size}`, file]));
      for (const file of list) {
        const key = `${file.name}:${file.size}`;
        if (!map.has(key)) map.set(key, file);
      }
      return [...map.values()];
    });
  };

  const handleDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    if (busy) return;
    if (event.dataTransfer.files?.length) addFiles(event.dataTransfer.files);
  };

  const handleImport = async () => {
    if (!files.length || busy) return;
    setBusy(true);
    setReport(null);
    setProgress({ current: 0, total: files.length, fileName: '', phase: 'reading' });

    try {
      const result = await importFiles(files, {
        playlistId: targetId || undefined,
        onProgress: setProgress,
      });
      setReport(result);
      setFiles([]);
      if (result.added > 0) {
        toast.success(
          `${result.added} ${result.added === 1 ? 'música importada' : 'músicas importadas'}.`
        );
      }
      if (result.failed > 0) {
        toast.error(`${result.failed} ${result.failed === 1 ? 'ficheiro falhou' : 'ficheiros falharam'}.`);
      }
      if (result.added === 0 && result.failed === 0 && result.skipped > 0) {
        toast.info('Todas as músicas selecionadas já existem na biblioteca.');
      }
    } catch (cause) {
      console.error(cause);
      toast.error('A importação falhou. Tenta novamente.');
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const handleClose = () => {
    if (busy) return;
    onClose();
  };

  const totalSize = files.reduce((sum, file) => sum + file.size, 0);
  const percent =
    progress && progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0;
  const targetPlaylist = playlists.find((playlist) => playlist.id === targetId);

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={report ? 'Importação concluída' : 'Importar músicas'}
      description={
        report
          ? useCloud
            ? 'Resumo da importação para a nuvem e para este dispositivo.'
            : 'Resumo da importação para este dispositivo.'
          : useCloud
            ? 'Seleciona vários ficheiros. São enviados para a nuvem e ficam disponíveis em todos os teus dispositivos.'
            : 'Seleciona vários ficheiros de áudio. As capas, títulos e artistas são lidos automaticamente.'
      }
      icon={
        <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-blue-600 to-cyan-400 text-white">
          {report ? <CheckCircle2 className="h-5 w-5" /> : <UploadCloud className="h-5 w-5" />}
        </div>
      }
      size="md"
      footer={
        report ? (
          <>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setReport(null);
                setFiles([]);
              }}
            >
              Importar mais
            </button>
            <button type="button" className="btn btn-primary" onClick={handleClose}>
              Concluído
            </button>
          </>
        ) : (
          <>
            <span className="mr-auto hidden text-[11px] text-slate-500 sm:block">
              {files.length
                ? `${files.length} ${files.length === 1 ? 'ficheiro' : 'ficheiros'} · ${formatBytes(totalSize)}`
                : 'MP3, M4A, FLAC, WAV, OGG…'}
            </span>
            <button type="button" className="btn btn-outline" onClick={handleClose} disabled={busy}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleImport}
              disabled={!files.length || busy}
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
              {busy ? 'A importar…' : `Importar${files.length ? ` ${files.length}` : ''}`}
            </button>
          </>
        )
      }
    >
      {report ? (
        <div className="space-y-4">
          <div className="flex items-center gap-4 rounded-xl border border-blue-400/20 bg-blue-500/[0.07] p-4">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-blue-500/15 text-blue-400">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <p className="text-lg font-bold text-white">
                {report.added} {report.added === 1 ? 'música adicionada' : 'músicas adicionadas'}
              </p>
              <p className="text-xs text-slate-400">
                {report.uploaded > 0 ? `${report.uploaded} na nuvem · ` : ''}
                {report.skipped > 0 ? `${report.skipped} ignoradas (já existiam) · ` : ''}
                {report.failed > 0 ? `${report.failed} com erro` : 'Importação sem erros'}
              </p>
            </div>
          </div>

          {targetPlaylist ? (
            <p className="flex items-center gap-2 rounded-lg bg-white/[0.03] px-3 py-2 text-xs text-slate-300">
              <ListMusic className="h-3.5 w-3.5 text-blue-400" />
              Adicionadas à playlist “{targetPlaylist.name}”.
            </p>
          ) : null}

          {report.errors.length ? (
            <div className="rounded-lg border border-red-400/20 bg-red-500/[0.06] p-3">
              <p className="mb-1.5 text-xs font-semibold text-red-300">Ficheiros com problemas</p>
              <ul className="max-h-32 space-y-1 overflow-y-auto text-[11px] leading-relaxed text-red-200/80">
                {report.errors.map((error, index) => (
                  <li key={index}>• {error}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {report.warnings.length ? (
            <div className="rounded-lg border border-amber-400/20 bg-amber-500/[0.06] p-3">
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                <CloudUpload className="h-3.5 w-3.5" />
                Avisos da nuvem
              </p>
              <ul className="max-h-28 space-y-1 overflow-y-auto text-[11px] leading-relaxed text-amber-200/80">
                {report.warnings.map((warning, index) => (
                  <li key={index}>• {warning}</li>
                ))}
              </ul>
              <p className="mt-1.5 text-[10px] text-amber-200/60">
                Podes enviar as músicas locais mais tarde em Definições → Nuvem.
              </p>
            </div>
          ) : null}

          <p className="text-[11px] leading-relaxed text-slate-500">
            {report.uploaded > 0
              ? 'As músicas estão na nuvem e podem ser ouvidas em streaming em qualquer dispositivo. Usa o botão de download para as guardar offline.'
              : 'As músicas estão guardadas neste dispositivo. Podes encontrá-las na biblioteca e criar playlists.'}
          </p>
        </div>
      ) : busy ? (
        <div className="space-y-4 py-2">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-blue-500/10 text-blue-400">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-white">
                {progress?.fileName || 'A preparar importação…'}
              </p>
              <p className="text-xs text-slate-500">
                {progress ? PHASE_LABEL[progress.phase] : 'A iniciar…'}
              </p>
            </div>
            <span className="text-sm font-semibold tabular-nums text-blue-300">{percent}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-400 transition-all"
              style={{ width: `${percent}%` }}
            />
          </div>
          <p className="text-center text-[11px] text-slate-500">
            {progress ? `${progress.current} de ${progress.total}` : `${files.length} ficheiros`} ·
            Não feches esta janela
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div
            role="button"
            tabIndex={0}
            onClick={() => inputRef.current?.click()}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                inputRef.current?.click();
              }
            }}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/70 ${
              dragging
                ? 'border-blue-400/60 bg-blue-500/[0.08]'
                : 'border-white/10 bg-white/[0.02] hover:border-blue-400/30 hover:bg-blue-500/[0.03]'
            }`}
          >
            <div className="grid h-12 w-12 place-items-center rounded-full bg-blue-500/10 text-blue-400">
              <UploadCloud className="h-6 w-6" />
            </div>
            <p className="mt-3 text-sm font-semibold text-white">
              Arrasta os ficheiros para aqui
            </p>
            <p className="mt-1 text-xs text-slate-500">
              ou <span className="font-semibold text-blue-400">clica para selecionar</span> vários
              ficheiros
            </p>
            <p className="mt-2 text-[10px] uppercase tracking-wide text-slate-600">
              MP3 · M4A · FLAC · WAV · OGG · OPUS
            </p>
          </div>

          <input
            ref={inputRef}
            type="file"
            accept="audio/*,.mp3,.m4a,.flac,.wav,.ogg,.opus,.aac"
            multiple
            className="sr-only"
            onChange={(event) => {
              if (event.target.files?.length) addFiles(event.target.files);
              event.target.value = '';
            }}
          />

          {files.length ? (
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-300">
                  {files.length} {files.length === 1 ? 'ficheiro selecionado' : 'ficheiros selecionados'}
                </span>
                <button
                  type="button"
                  onClick={() => setFiles([])}
                  className="text-[11px] font-medium text-slate-500 transition hover:text-white"
                >
                  Limpar
                </button>
              </div>
              <ul className="max-h-44 space-y-0.5 overflow-y-auto rounded-lg border border-white/[0.06] p-1">
                {files.map((file) => (
                  <li
                    key={`${file.name}:${file.size}`}
                    className="flex items-center gap-2.5 rounded-md px-2 py-1.5 hover:bg-white/[0.04]"
                  >
                    <FileAudio className="h-4 w-4 shrink-0 text-blue-400/80" />
                    <span className="min-w-0 flex-1 truncate text-xs text-slate-200">
                      {file.name}
                    </span>
                    <span className="shrink-0 text-[10px] tabular-nums text-slate-500">
                      {formatBytes(file.size)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setFiles((current) =>
                          current.filter(
                            (item) => !(item.name === file.name && item.size === file.size)
                          )
                        )
                      }
                      className="rounded-full p-1 text-slate-500 transition hover:bg-white/10 hover:text-white"
                      aria-label={`Remover ${file.name}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div>
            <label htmlFor="import-playlist" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Adicionar as músicas a…
            </label>
            <select
              id="import-playlist"
              value={targetId}
              onChange={(event) => setTargetId(event.target.value)}
              className="input text-xs"
            >
              <option value="">Apenas à biblioteca</option>
              {playlists.map((playlist) => (
                <option key={playlist.id} value={playlist.id}>
                  {playlist.name}
                </option>
              ))}
            </select>
          </div>

          <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-500">
            <CloudUpload className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-400" />
            {useCloud
              ? 'O áudio e as capas são enviados para o teu bucket Supabase. Ficam disponíveis por streaming em todos os dispositivos e podes baixá-los para offline.'
              : cloudConfigured
                ? 'Estás offline: as músicas ficam guardadas neste dispositivo. Depois podes enviá-las para a nuvem em Definições → Nuvem.'
                : 'Os ficheiros são guardados no IndexedDB deste navegador. Configura o Supabase para sincronizar entre dispositivos.'}
          </p>
        </div>
      )}
    </Modal>
  );
}
