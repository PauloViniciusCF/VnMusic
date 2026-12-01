import { useState, type ReactNode } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  FileJson,
  HardDrive,
  Info,
  MonitorDown,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useLibrary } from '../../context/LibraryProvider';
import { useToast } from '../../context/ToastProvider';
import { formatBytes, trackCountLabel } from '../../lib/format';
import { ConfirmDialog } from '../ui/ConfirmDialog';

function Section({
  title,
  description,
  icon,
  children,
}: {
  title: string;
  description?: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="panel p-5">
      <div className="flex items-start gap-3">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-blue-500/10 text-blue-400">
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-white">{title}</h2>
          {description ? <p className="mt-1 text-xs leading-relaxed text-slate-500">{description}</p> : null}
          <div className="mt-4">{children}</div>
        </div>
      </div>
    </section>
  );
}

export function SettingsView() {
  const {
    tracks,
    playlists,
    liked,
    storageInfo,
    refreshStorage,
    offlineSim,
    setOfflineSim,
    isOffline,
    installAvailable,
    isInstalled,
    promptInstall,
    resetLibrary,
  } = useLibrary();
  const toast = useToast();
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const usage = storageInfo?.usage ?? 0;
  const quota = storageInfo?.quota ?? 0;
  const percent = quota > 0 ? Math.min(100, (usage / quota) * 100) : 0;

  const handleInstall = async () => {
    const outcome = await promptInstall();
    if (outcome === 'unavailable') {
      toast.info('Usa o menu do navegador para instalar ou adicionar ao ecrã principal.');
    }
  };

  const handleExport = () => {
    const payload = {
      app: 'VnMusic',
      version: 1,
      exportedAt: new Date().toISOString(),
      tracks: tracks.map(({ id, title, artist, album, year, duration, fileName, addedAt }) => ({
        id,
        title,
        artist,
        album,
        year,
        duration,
        fileName,
        addedAt,
      })),
      playlists,
      liked,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `vnmusic-biblioteca-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    toast.success('Metadados exportados para JSON. Os ficheiros de áudio permanecem no dispositivo.');
  };

  const handleReset = async () => {
    setResetting(true);
    try {
      await resetLibrary();
      toast.success('Biblioteca apagada. O VnMusic está como novo.');
      setResetOpen(false);
    } catch (cause) {
      console.error(cause);
      toast.error('Não foi possível apagar a biblioteca.');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl animate-fade-in space-y-4">
      <header className="mb-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-blue-300/80">
          VnMusic
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          Definições
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Aplicação, armazenamento offline e privacidade.
        </p>
      </header>

      <Section
        title="Aplicação instalável"
        description="O VnMusic é uma PWA. Pode ser instalado no telemóvel ou no computador e aberto em ecrã inteiro."
        icon={<Smartphone className="h-4 w-4" />}
      >
        <div className="flex flex-wrap items-center gap-2">
          {isInstalled ? (
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-400/25 bg-blue-500/10 px-3 py-1.5 text-xs font-medium text-blue-300">
              <CheckCircle2 className="h-4 w-4" />
              Instalada neste dispositivo
            </span>
          ) : installAvailable ? (
            <button type="button" onClick={handleInstall} className="btn btn-primary text-xs">
              <MonitorDown className="h-4 w-4" />
              Instalar VnMusic
            </button>
          ) : (
            <span className="chip text-slate-400">
              <Wifi className="h-3 w-3" />
              Instalação manual pelo navegador
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              void refreshStorage();
              toast.info('Estado atualizado.');
            }}
            className="btn btn-ghost text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Atualizar estado
          </button>
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
              <Smartphone className="h-3.5 w-3.5 text-blue-400" />
              iPhone / iPad
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
              No Safari, toca em Partilhar → “Adicionar ao ecrã principal”.
            </p>
          </div>
          <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
              <MonitorDown className="h-3.5 w-3.5 text-blue-400" />
              Android / Desktop
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
              No Chrome ou Edge, usa o menu → “Instalar aplicação”.
            </p>
          </div>
        </div>
      </Section>

      <Section
        title="Reprodução offline"
        description="Todas as músicas são guardadas no IndexedDB deste navegador. Depois de importadas, não precisas de internet para ouvir."
        icon={isOffline ? <WifiOff className="h-4 w-4" /> : <Wifi className="h-4 w-4" />}
      >
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium ${
              isOffline
                ? 'border-blue-400/25 bg-blue-500/10 text-blue-300'
                : 'border-emerald-400/20 bg-emerald-500/10 text-emerald-300'
            }`}
          >
            {isOffline ? <WifiOff className="h-3.5 w-3.5" /> : <Wifi className="h-3.5 w-3.5" />}
            {offlineSim ? 'Offline simulado' : isOffline ? 'Sem ligação à rede' : 'Ligado à rede'}
          </span>

          <button
            type="button"
            role="switch"
            aria-checked={offlineSim}
            onClick={() => {
              setOfflineSim(!offlineSim);
              toast.info(
                !offlineSim
                  ? 'Modo offline simulado ativado. A reprodução local continua disponível.'
                  : 'Modo offline simulado desativado.'
              );
            }}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition ${
              offlineSim ? 'bg-blue-500' : 'bg-white/15'
            }`}
            aria-label="Simular modo offline"
          >
            <span
              className={`inline-block h-[18px] w-[18px] transform rounded-full bg-white transition ${
                offlineSim ? 'translate-x-[23px]' : 'translate-x-[3px]'
              }`}
            />
          </button>
          <span className="text-xs text-slate-400">Simular modo offline</span>
        </div>

        <div className="mt-4 rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-medium text-slate-300">
              <HardDrive className="h-3.5 w-3.5 text-blue-400" />
              Armazenamento usado
            </span>
            <span className="tabular-nums text-slate-400">
              {formatBytes(usage)}
              {quota > 0 ? ` de ${formatBytes(quota)}` : ''}
            </span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-400 transition-all"
              style={{ width: `${Math.max(percent, usage > 0 ? 1 : 0)}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
            A cache da aplicação (service worker) permite abrir o VnMusic sem internet. O áudio
            nunca sai do teu equipamento.
          </p>
        </div>
      </Section>

      <Section
        title="Biblioteca e dados"
        description="Tudo é local. Podes exportar os metadados das playlists ou apagar toda a biblioteca."
        icon={<Database className="h-4 w-4" />}
      >
        <div className="grid grid-cols-3 gap-2">
          {[
            { label: 'Músicas', value: tracks.length },
            { label: 'Playlists', value: playlists.length },
            { label: 'Curtidas', value: liked.length },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2.5 text-center"
            >
              <p className="text-lg font-bold tabular-nums text-white">{stat.value}</p>
              <p className="text-[10px] uppercase tracking-wide text-slate-500">{stat.label}</p>
            </div>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={handleExport} className="btn btn-ghost text-xs">
            <FileJson className="h-3.5 w-3.5" />
            Exportar metadados
          </button>
          <button type="button" onClick={() => setResetOpen(true)} className="btn btn-outline text-xs hover:border-red-400/40 hover:text-red-300">
            <Trash2 className="h-3.5 w-3.5" />
            Apagar tudo
          </button>
        </div>
        <p className="mt-2.5 flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-500">
          <Info className="mt-0.5 h-3 w-3 shrink-0" />
          A exportação inclui apenas metadados e playlists — os ficheiros de áudio não são
          exportados, porque permanecem no armazenamento local do navegador.
        </p>
      </Section>

      <Section
        title="Privacidade e sobre"
        description="Sem contas, sem servidores, sem rastreio."
        icon={<ShieldCheck className="h-4 w-4" />}
      >
        <div className="space-y-2 text-xs leading-relaxed text-slate-400">
          <p>
            <strong className="font-semibold text-slate-200">VnMusic 1.0.0</strong> — leitor de
            música PWA construído com React, TypeScript, Tailwind CSS, Vite e IndexedDB.
          </p>
          <p>
            {trackCountLabel(tracks.length)} guardadas neste navegador. Nenhum dado é enviado para
            a internet. As capas e metadados são lidos diretamente dos teus ficheiros (ID3v2,
            ID3v1 e Vorbis comments).
          </p>
          <p className="flex items-center gap-1.5 text-slate-500">
            <Download className="h-3 w-3" />
            Pronto para publicar num repositório GitHub e alojar em GitHub Pages.
          </p>
        </div>
      </Section>

      <ConfirmDialog
        open={resetOpen}
        title="Apagar toda a biblioteca?"
        description="Todas as músicas, playlists e curtidas serão apagadas deste dispositivo. Esta ação é irreversível."
        confirmLabel="Apagar tudo"
        busy={resetting}
        onConfirm={handleReset}
        onClose={() => setResetOpen(false)}
      />
    </div>
  );
}
