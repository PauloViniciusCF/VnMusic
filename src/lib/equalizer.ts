/**
 * Equalizador de 5 bandas baseado na Web Audio API.
 *
 * O elemento <audio> do leitor é encaminhado uma única vez por
 * `createMediaElementSource` para uma cadeia de BiquadFilterNode. Desligar o
 * equalizador coloca os ganhos a 0 dB — o grafo mantém-se intacto, por isso a
 * reprodução nunca é interrompida.
 */

export interface EqualizerBand {
  key: string;
  /** Frequência curta mostrada por baixo do slider (ex.: "3.6 kHz"). */
  label: string;
  /** Nome descritivo da banda (ex.: "Médios-altos"). */
  name: string;
  frequency: number;
  type: BiquadFilterType;
  q: number;
}

export const EQ_BANDS: EqualizerBand[] = [
  { key: 'subbass', label: '60 Hz', name: 'Sub-graves', frequency: 60, type: 'lowshelf', q: 0.7 },
  { key: 'bass', label: '230 Hz', name: 'Graves', frequency: 230, type: 'peaking', q: 1 },
  { key: 'mid', label: '910 Hz', name: 'Médios', frequency: 910, type: 'peaking', q: 1 },
  {
    key: 'uppermid',
    label: '3.6 kHz',
    name: 'Médios-altos',
    frequency: 3600,
    type: 'peaking',
    q: 1,
  },
  { key: 'treble', label: '14 kHz', name: 'Agudos', frequency: 14000, type: 'highshelf', q: 0.7 },
];

export const EQ_MIN_GAIN = -12;
export const EQ_MAX_GAIN = 12;
export const FLAT_GAINS: number[] = EQ_BANDS.map(() => 0);

export type EqualizerPresetId =
  | 'flat'
  | 'bass'
  | 'pop'
  | 'rock'
  | 'vocal'
  | 'electronic'
  | 'custom';

export interface EqualizerPreset {
  id: EqualizerPresetId;
  label: string;
  gains: number[];
}

export const EQ_PRESETS: EqualizerPreset[] = [
  { id: 'flat', label: 'Flat (Normal)', gains: [...FLAT_GAINS] },
  { id: 'bass', label: 'Bass Boost (Graves)', gains: [10, 7, 1, 0, 0] },
  { id: 'pop', label: 'Pop', gains: [-1, 2, 4, 2, -1] },
  { id: 'rock', label: 'Rock', gains: [5, 3, -1, 3, 5] },
  { id: 'vocal', label: 'Vocal', gains: [-3, -1, 3, 5, 2] },
  { id: 'electronic', label: 'Eletrónica', gains: [6, 3, 0, 3, 6] },
  { id: 'custom', label: 'Personalizado', gains: [] },
];

export interface EqualizerSettings {
  enabled: boolean;
  preset: EqualizerPresetId;
  gains: number[];
}

const STORAGE_KEY = 'vnmusic.equalizer.v1';

export function clampGain(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(EQ_MAX_GAIN, Math.max(EQ_MIN_GAIN, Math.round(value)));
}

function sanitizeGains(value: unknown): number[] {
  if (!Array.isArray(value)) return [...FLAT_GAINS];
  return EQ_BANDS.map((_, index) => clampGain(Number(value[index]) || 0));
}

function isPresetId(value: unknown): value is EqualizerPresetId {
  return typeof value === 'string' && EQ_PRESETS.some((preset) => preset.id === value);
}

export function loadEqualizerSettings(): EqualizerSettings {
  const fallback: EqualizerSettings = {
    enabled: false,
    preset: 'flat',
    gains: [...FLAT_GAINS],
  };
  if (typeof window === 'undefined') return fallback;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const value = JSON.parse(raw) as Partial<EqualizerSettings> | null;
    if (!value || typeof value !== 'object') return fallback;
    return {
      enabled: Boolean(value.enabled),
      preset: isPresetId(value.preset) ? value.preset : 'custom',
      gains: sanitizeGains(value.gains),
    };
  } catch {
    return fallback;
  }
}

export function saveEqualizerSettings(settings: EqualizerSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch (error) {
    console.warn('Não foi possível guardar o equalizador:', error);
  }
}

/** Formata um ganho para apresentação: "+4 dB", "0 dB", "−3 dB". */
export function formatGain(value: number): string {
  const rounded = Math.round(value);
  const sign = rounded > 0 ? '+' : rounded < 0 ? '\u2212' : '';
  return `${sign}${Math.abs(rounded)} dB`;
}

/**
 * Cria e mantém o grafo de áudio. Só deve ser instanciado uma vez por
 * elemento <audio> (o `createMediaElementSource` é irreversível).
 */
export class EqualizerEngine {
  private readonly audio: HTMLAudioElement;
  private context: AudioContext | null = null;
  private filters: BiquadFilterNode[] = [];
  private enabled: boolean;
  private gains: number[];

  constructor(audio: HTMLAudioElement, settings: EqualizerSettings) {
    this.audio = audio;
    this.enabled = settings.enabled;
    this.gains = sanitizeGains(settings.gains);
  }

  /**
   * Constrói o grafo no primeiro gesto do utilizador (política de autoplay).
   * Chamadas seguintes apenas retomam o contexto, se estiver suspenso.
   * Devolve `true` quando o grafo está operacional.
   */
  ensureGraph(): boolean {
    if (this.context) {
      this.resume();
      return true;
    }
    if (typeof window === 'undefined') return false;

    const AudioContextCtor =
      window.AudioContext ??
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return false;

    try {
      // Criar os filtros antes de encaminhar o elemento evita ficar sem som
      // caso alguma criação falhe.
      const context = new AudioContextCtor();
      const filters = EQ_BANDS.map((band) => {
        const filter = context.createBiquadFilter();
        filter.type = band.type;
        filter.frequency.value = band.frequency;
        filter.Q.value = band.q;
        filter.gain.value = 0;
        return filter;
      });

      const source = context.createMediaElementSource(this.audio);

      try {
        source.connect(filters[0]);
        for (let index = 1; index < filters.length; index += 1) {
          filters[index - 1].connect(filters[index]);
        }
        filters[filters.length - 1].connect(context.destination);
      } catch (cause) {
        // Nunca deixar o elemento sem saída audível.
        console.warn('Ligação do equalizador incompleta, a usar saída direta:', cause);
        try {
          source.disconnect();
        } catch {
          // Ignorar.
        }
        source.connect(context.destination);
      }

      this.context = context;
      this.filters = filters;
      this.apply();
      this.resume();
      return true;
    } catch (cause) {
      console.warn('Não foi possível iniciar o equalizador:', cause);
      return false;
    }
  }

  /** Retoma o contexto após um gesto do utilizador. */
  resume(): void {
    if (this.context && this.context.state !== 'running') {
      void this.context.resume().catch(() => undefined);
    }
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.apply();
  }

  setGains(gains: number[]): void {
    this.gains = sanitizeGains(gains);
    this.apply();
  }

  /** Aplica os ganhos guardados (ou 0 dB quando desligado) com uma rampa curta. */
  private apply(): void {
    const context = this.context;
    if (!context) return;
    const now = context.currentTime;
    this.filters.forEach((filter, index) => {
      const target = this.enabled ? this.gains[index] ?? 0 : 0;
      try {
        filter.gain.cancelScheduledValues(now);
        filter.gain.setTargetAtTime(target, now, 0.02);
      } catch {
        filter.gain.value = target;
      }
    });
  }
}
