import { useState, type CSSProperties, type ReactNode } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  CloudOff,
  CloudUpload,
  Database,
  Download,
  FileJson,
  HardDrive,
  Info,
  Loader2,
  MonitorDown,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useLibrary } from '../../context/LibraryProvider';
import { usePlayer } from '../../context/PlayerProvider';
import { useToast } from '../../context/ToastProvider';
import {
  EQ_BANDS,
  EQ_MAX_GAIN,
  EQ_MIN_GAIN,
  EQ_PRESETS,
  formatGain,
} from '../../lib/equalizer';
import { formatBytes, formatRelative, trackCountLabel } from '../../lib/format';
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
    cloudConfigured,
    cloudStatus,
    lastSyncedAt,
    syncNow,
    uploadLocalTracks,
    downloadedSet,
  } = useLibrary();
  const toast = useToast();
  const {
    eqEnabled,
    eqGains,
    eqPreset,
    setEqEnabled,
    setEqGain,
    setEqPreset,
    resetEq,
  } = usePlayer();
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const usage = storageInfo?.usage ?? 0;
  const quota = storageInfo?.quota ?? 0;
  const percent = quota > 0 ? Math.min(100, (usage / quota) * 100) : 0;
  const cloudTracks = tracks.filter((track) => track.audioUrl).length;
  const localOnlyTracks = tracks.filter((track) => !track.remote).length;
  const downloadedTracks = tracks.filter((track) => downloadedSet.has(track.id)).length;
  const cloudBusy = cloudStatus === 'syncing';

  const cloudLabel: Record<typeof cloudStatus, string> = {
    disabled: 'Modo local',
    idle: 'Pronta',
    syncing: 'A sincronizar…',
    synced: 'Sincronizado',
    offline: 'Sem internet',
    error: 'Erro de sincronização',
  };

  const cloudTone =
    cloudStatus === 'synced'
      ? 'border-blue-400/25 bg-blue-500/10 text-blue-300'
      : cloudStatus === 'error'
        ? 'border-red-400/25 bg-red-500/10 text-red-300'
        : cloudStatus === 'offline'
          ? 'border-amber-400/25 bg-amber-500/10 text-amber-300'
          : 'border-white/10 bg-white/[0.04] text-slate-300';

  const CloudStatusIcon =
    cloudStatus === 'synced'
      ? CheckCircle2
      : cloudStatus === 'syncing'
        ? Loader2
        : cloudStatus === 'error'
          ? AlertCircle
          : cloudStatus === 'offline'
            ? CloudOff
            : Cloud;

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
      tracks: tracks.map(
        ({ id, title, artist, album, year, duration, fileName, addedAt, audioUrl, coverUrl, remote }) => ({
          id,
          title,
          artist,
          album,
          year,
          duration,
          fileName,
          addedAt,
          audioUrl,
          coverUrl,
          remote: Boolean(remote),
        })
      ),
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
      toast.error(
        cause instanceof Error ? cause.message : 'Não foi possível apagar a biblioteca.'
      );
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
          Equalizador, aplicação, sincronização na nuvem, downloads offline e privacidade.
        </p>
      </header>

      <section
        id="equalizador"
        aria-labelledby="equalizador-titulo"
        className="scroll-mt-24 rounded-2xl border border-white/10 bg-white/5 p-6"
      >
        <div className="flex items-start gap-3">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-blue-500/10 text-blue-400">
            <SlidersHorizontal className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 id="equalizador-titulo" className="text-sm font-semibold text-white">
                  Equalizador
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Ajusta o som em cinco bandas. As alterações aplicam-se em tempo real, sem
                  interromper a reprodução.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={eqEnabled}
                aria-label={eqEnabled ? 'Desligar equalizador' : 'Ligar equalizador'}
                onClick={() => setEqEnabled(!eqEnabled)}
                className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full border transition ${
                  eqEnabled
                    ? 'border-blue-400/50 bg-blue-500/80'
                    : 'border-white/15 bg-white/10'
                }`}
              >
                <span
                  className={`absolute top-0.5 h-[18px] w-[18px] rounded-full bg-white shadow transition-transform duration-200 ${
                    eqEnabled ? 'translate-x-[22px]' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>

            <div className="mt-5">
              <p className="label">Predefinições</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {EQ_PRESETS.filter((preset) => preset.id !== 'custom').map((preset) => {
                  const active = eqPreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setEqPreset(preset.id)}
                      aria-pressed={active}
                      className={`rounded-full border px-3 py-1.5 text-[11px] font-medium transition ${
                        active
                          ? 'border-blue-400/40 bg-blue-500/15 text-blue-200'
                          : 'border-white/10 bg-white/[0.04] text-slate-300 hover:border-white/20 hover:bg-white/[0.08]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
                {eqPreset === 'custom' ? (
                  <span className="rounded-full border border-blue-400/40 bg-blue-500/15 px-3 py-1.5 text-[11px] font-medium text-blue-200">
                    Personalizado
                  </span>
                ) : null}
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-white/[0.06] bg-surface-950/40 px-2 py-4 sm:px-4">
              <div className="flex items-start justify-between gap-1">
                {EQ_BANDS.map((band, index) => {
                  const value = eqGains[index] ?? 0;
                  const fill =
                    ((value - EQ_MIN_GAIN) / (EQ_MAX_GAIN - EQ_MIN_GAIN)) * 100;
                  return (
                    <div
                      key={band.key}
                      className="flex min-w-0 flex-1 flex-col items-center gap-1.5"
                    >
                      <span className="text-[10px] font-semibold tabular-nums text-slate-300">
                        {formatGain(value)}
                      </span>
                      <div className="eq-band-slider">
                        <input
                          type="range"
                          min={EQ_MIN_GAIN}
                          max={EQ_MAX_GAIN}
                          step={1}
                          value={value}
                          onChange={(event) => setEqGain(index, Number(event.target.value))}
                          aria-label={`${band.name} (${band.label})`}
                          aria-valuetext={formatGain(value)}
                          style={{ '--fill': `${fill}%` } as CSSProperties}
                          className="slider"
                        />
                      </div>
                      <span className="text-[10px] font-medium text-slate-400">{band.label}</span>
                      <span className="hidden text-[9px] uppercase tracking-wide text-slate-600 sm:block">
                        {band.name}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    eqEnabled ? 'bg-blue-400' : 'bg-slate-600'
                  }`}
                  aria-hidden
                />
                {eqEnabled
                  ? 'Ativo — alterações aplicadas em tempo real'
                  : 'Desligado — áudio sem equalização'}
              </p>
              <button
                type="button"
                onClick={resetEq}
                className="btn btn-outline h-8 px-3 text-[11px]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Resetar
              </button>
            </div>
          </div>
        </div>
      </section>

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
        title="Nuvem e sincronização"
        description={
          cloudConfigured
            ? 'As músicas e playlists são sincronizadas com o Supabase e aparecem em todos os dispositivos.'
            : 'O VnMusic está em modo local. Configura o Supabase para sincronizar músicas e playlists entre dispositivos.'
        }
        icon={<Cloud className="h-4 w-4" />}
      >
        {cloudConfigured ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium ${cloudTone}`}
              >
                <CloudStatusIcon
                  className={`h-3.5 w-3.5 ${cloudStatus === 'syncing' ? 'animate-spin' : ''}`}
                />
                {cloudLabel[cloudStatus]}
              </span>
              {lastSyncedAt ? (
                <span className="text-[11px] text-slate-500">
                  Última sincronização: {formatRelative(lastSyncedAt)}
                </span>
              ) : (
                <span className="text-[11px] text-slate-500">Ainda sem sincronização</span>
              )}
              <button
                type="button"
                onClick={() => void syncNow()}
                disabled={cloudBusy || isOffline}
                className="btn btn-ghost text-xs"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${cloudBusy ? 'animate-spin' : ''}`} />
                Sincronizar agora
              </button>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2">
              {[
                { label: 'Na nuvem', value: cloudTracks },
                { label: 'Offline', value: downloadedTracks },
                { label: 'Por enviar', value: localOnlyTracks },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2.5 text-center"
                >
                  <p className="text-lg font-bold tabular-nums text-white">{stat.value}</p>
                  <p className="text-[10px] uppercase tracking-wide text-slate-500">
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>

            {localOnlyTracks > 0 ? (
              <button
                type="button"
                onClick={() => void uploadLocalTracks()}
                disabled={cloudBusy || isOffline}
                className="btn btn-outline mt-3 text-xs"
              >
                <CloudUpload className="h-3.5 w-3.5" />
                Enviar {localOnlyTracks}{' '}
                {localOnlyTracks === 1 ? 'música local' : 'músicas locais'} para a nuvem
              </button>
            ) : null}

            <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
              As músicas tocam por streaming a partir do URL público da nuvem. O botão de download
              guarda o áudio no IndexedDB deste dispositivo para ouvires sem internet.
            </p>
          </>
        ) : (
          <div className="space-y-3 text-xs leading-relaxed text-slate-400">
            <p>
              Para ativar a nuvem, cria um ficheiro{' '}
              <span className="font-mono text-slate-200">.env</span> na raiz do projeto:
            </p>
            <pre className="overflow-x-auto rounded-lg border border-white/[0.06] bg-black/30 p-3 font-mono text-[10px] leading-relaxed text-slate-300">{`VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
VITE_CLOUDINARY_CLOUD_NAME=xxxx
VITE_CLOUDINARY_UPLOAD_PRESET=xxxx`}</pre>
            <p>
              Depois corre o SQL em <span className="font-mono text-slate-300">supabase/schema.sql</span>{' '} 
              (instruções no README) e reinicia o servidor.
            </p>
            <button type="button" onClick={() => void syncNow()} className="btn btn-ghost text-xs">
              <RefreshCw className="h-3.5 w-3.5" />
              Verificar configuração
            </button>
          </div>
        )}
      </Section>

      <Section
        title="Reprodução offline"
        description="As músicas que baixares ficam no IndexedDB deste dispositivo. As restantes tocam por streaming a partir da nuvem."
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
            A cache da aplicação (service worker) permite abrir o VnMusic sem internet. Os
            downloads ficam neste navegador; as músicas não baixadas são reproduzidas a partir da
            nuvem.
          </p>
        </div>
      </Section>

      <Section
        title="Biblioteca e dados"
        description={
          cloudConfigured
            ? 'A biblioteca está sincronizada com a nuvem e em cache neste dispositivo. Podes exportar os metadados ou apagar tudo.'
            : 'Tudo é local neste dispositivo. Podes exportar os metadados das playlists ou apagar toda a biblioteca.'
        }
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
        description={
          cloudConfigured
            ? 'Sem contas, sem rastreio. Os metadados ficam no teu projeto Supabase, os ficheiros no Cloudinary e os downloads neste dispositivo.'
            : 'Sem contas, sem servidores, sem rastreio.'
        }
        icon={<ShieldCheck className="h-4 w-4" />}
      >
        <div className="space-y-2 text-xs leading-relaxed text-slate-400">
          <p>
            <strong className="font-semibold text-slate-200">VnMusic 1.1.0</strong> — plataforma
            pessoal de streaming construída com React, TypeScript, Tailwind CSS, Vite, IndexedDB,
            Supabase e Cloudinary.
          </p>
          <p>
            {trackCountLabel(tracks.length)} na biblioteca. As capas e metadados são lidos
            diretamente dos teus ficheiros (ID3v2, ID3v1 e Vorbis comments).
            {cloudConfigured
              ? ' Nenhum dado é enviado para terceiros: apenas para os serviços que configurares.'
              : ' Nenhum dado é enviado para a internet.'}
          </p>
          <p className="text-slate-500">
            <span className="font-semibold text-slate-300">Desenvolvido por Paulo Vinícius</span>
            <br />© 2026 VnMusic — Todos os direitos reservados.
          </p>
          <p className="flex items-center gap-1.5 text-slate-500">
            <Download className="h-3 w-3" />
            Alojamento otimizado para a Vercel.
          </p>
        </div>
      </Section>

      <ConfirmDialog
        open={resetOpen}
        title="Apagar toda a biblioteca?"
        description={
          cloudConfigured
            ? 'Todas as músicas, playlists e downloads serão apagados deste dispositivo e dos metadados no Supabase. Os ficheiros no Cloudinary não são removidos. Esta ação é irreversível.'
            : 'Todas as músicas, playlists e curtidas serão apagadas deste dispositivo. Esta ação é irreversível.'
        }
        confirmLabel="Apagar tudo"
        busy={resetting}
        onConfirm={handleReset}
        onClose={() => setResetOpen(false)}
      />
    </div>
  );
}
