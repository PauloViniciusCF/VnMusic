export interface LyricLine {
  /** Instante (em segundos) em que a frase começa. */
  time: number;
  text: string;
}

export interface ParsedLyrics {
  synced: boolean;
  lines: LyricLine[];
  /** Letra completa, usada quando não há timestamps. */
  plain: string;
}

export interface RemoteLyrics {
  syncedLyrics: string | null;
  plainLyrics: string | null;
  instrumental: boolean;
}

/* ------------------------------------------------------------------------ */
/* Parser LRC                                                                */
/* ------------------------------------------------------------------------ */

// [mm:ss], [mm:ss.xx], [mm:ss.xxx] e [mm:ss:xx].
const TIMESTAMP_PATTERN = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
const METADATA_PATTERN =
  /^\[(ti|ar|al|by|offset|re|ve|length|au|lyricist|language|tool)\s*:[^\]]*\]$/i;
// Enhanced LRC: timestamps por palavra (<mm:ss.xx>).
const WORD_TIMING_PATTERN = /<\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?>/g;
const OFFSET_PATTERN = /\[offset\s*:\s*([+-]?\d+)\]/i;

function parseStamp(minutes: string, seconds: string, fraction?: string): number {
  const fractionSeconds = fraction ? Number(`0.${fraction}`) : 0;
  return Number(minutes) * 60 + Number(seconds) + fractionSeconds;
}

/**
 * Interpreta uma letra em formato LRC ou texto simples.
 * Devolve `null` quando não há conteúdo útil.
 */
export function parseLyrics(raw: string | null | undefined): ParsedLyrics | null {
  if (!raw) return null;

  const normalized = raw.replace(/\r\n?/g, '\n').replace(/\0/g, '').trim();
  if (!normalized) return null;

  const offsetMatch = normalized.match(OFFSET_PATTERN);
  const offsetSeconds = offsetMatch ? Number(offsetMatch[1]) / 1000 : 0;

  const timed: LyricLine[] = [];
  const plainLines: string[] = [];

  for (const rawLine of normalized.split('\n')) {
    const line = rawLine.trim();

    if (!line) {
      plainLines.push('');
      continue;
    }

    const stamps = [...line.matchAll(TIMESTAMP_PATTERN)];
    if (!stamps.length) {
      if (!METADATA_PATTERN.test(line)) plainLines.push(line);
      continue;
    }

    const text = line
      .replace(TIMESTAMP_PATTERN, '')
      .replace(WORD_TIMING_PATTERN, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    if (!text) continue;

    for (const stamp of stamps) {
      const time = Math.max(0, parseStamp(stamp[1], stamp[2], stamp[3]) - offsetSeconds);
      timed.push({ time, text });
    }
  }

  if (timed.length) {
    timed.sort((a, b) => a.time - b.time);
    return { synced: true, lines: timed, plain: '' };
  }

  const plain = plainLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return plain ? { synced: false, lines: [], plain } : null;
}

/** Índice da última frase cujo início já passou. -1 antes da primeira. */
export function findActiveLine(lines: LyricLine[], currentTime: number): number {
  let low = 0;
  let high = lines.length - 1;
  let found = -1;
  const target = currentTime + 0.05;

  while (low <= high) {
    const middle = (low + high) >> 1;
    if (lines[middle].time <= target) {
      found = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }

  return found;
}

/* ------------------------------------------------------------------------ */
/* LRCLIB (letras públicas e gratuitas)                                      */
/* ------------------------------------------------------------------------ */

const LRCLIB_ENDPOINT = 'https://lrclib.net/api/get';

interface LrclibResponse {
  syncedLyrics?: string | null;
  plainLyrics?: string | null;
  instrumental?: boolean;
}

/**
 * Procura a letra no LRCLIB. Devolve `null` quando a música não existe lá
 * (HTTP 404) e lança erro em falhas de rede ou respostas inválidas.
 */
export async function fetchLyricsFromLrclib(
  params: { title: string; artist: string },
  signal?: AbortSignal
): Promise<RemoteLyrics | null> {
  const title = params.title.trim();
  const artist = params.artist.trim();
  if (!title || !artist) return null;

  const search = new URLSearchParams({ artist_name: artist, track_name: title });
  const response = await fetch(`${LRCLIB_ENDPOINT}?${search.toString()}`, {
    signal,
    headers: { Accept: 'application/json' },
  });

  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`LRCLIB respondeu com ${response.status}.`);

  const data = (await response.json()) as LrclibResponse;
  const syncedLyrics =
    typeof data.syncedLyrics === 'string' && data.syncedLyrics.trim() ? data.syncedLyrics : null;
  const plainLyrics =
    typeof data.plainLyrics === 'string' && data.plainLyrics.trim() ? data.plainLyrics : null;

  if (!syncedLyrics && !plainLyrics) return null;

  return { syncedLyrics, plainLyrics, instrumental: Boolean(data.instrumental) };
}

/* ------------------------------------------------------------------------ */
/* Cache local (localStorage)                                                */
/* ------------------------------------------------------------------------ */

const CACHE_KEY = 'vnmusic.lyrics.v1';
const CACHE_LIMIT = 150;
const MISSING_TTL = 6 * 60 * 60 * 1000;

interface CacheEntry {
  raw: string | null;
  at: number;
}

type CacheMap = Record<string, CacheEntry>;

function readCache(): CacheMap {
  if (typeof window === 'undefined') return {};
  try {
    const parsed = JSON.parse(window.localStorage.getItem(CACHE_KEY) ?? '{}') as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const cache: CacheMap = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (!value || typeof value !== 'object') continue;
      const entry = value as Partial<CacheEntry>;
      if (typeof entry.at !== 'number') continue;
      if (entry.raw !== null && typeof entry.raw !== 'string') continue;
      cache[key] = { raw: entry.raw ?? null, at: entry.at };
    }
    return cache;
  } catch {
    return {};
  }
}

function writeCache(cache: CacheMap): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch (error) {
    console.warn('Não foi possível guardar a letra em cache:', error);
  }
}

/**
 * `undefined` = sem entrada; `null` = já se procurou e não existe;
 * `string` = letra em cache.
 */
export function getCachedLyrics(trackId: string): string | null | undefined {
  const cache = readCache();
  const entry = cache[trackId];
  if (!entry) return undefined;

  if (entry.raw === null) {
    if (Date.now() - entry.at > MISSING_TTL) {
      delete cache[trackId];
      writeCache(cache);
      return undefined;
    }
    return null;
  }

  return entry.raw;
}

export function setCachedLyrics(trackId: string, raw: string | null): void {
  const cache = readCache();
  const value = raw && raw.trim() ? raw : null;
  cache[trackId] = { raw: value, at: Date.now() };

  const keys = Object.keys(cache);
  if (keys.length > CACHE_LIMIT) {
    keys.sort((a, b) => cache[a].at - cache[b].at);
    for (const key of keys.slice(0, keys.length - CACHE_LIMIT)) delete cache[key];
  }

  writeCache(cache);
}
