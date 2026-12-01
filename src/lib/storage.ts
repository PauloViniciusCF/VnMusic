import type { Playlist } from '../types';

const PLAYLISTS_KEY = 'vnmusic.playlists.v1';
const LIKED_KEY = 'vnmusic.liked.v1';
const SETTINGS_KEY = 'vnmusic.settings.v1';
const PLAYER_KEY = 'vnmusic.player.v1';

function readJSON<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJSON(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn(`Não foi possível guardar ${key}:`, error);
  }
}

export function loadPlaylists(): Playlist[] {
  const value = readJSON<unknown>(PLAYLISTS_KEY, []);
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Playlist => {
      if (!item || typeof item !== 'object') return false;
      const candidate = item as Partial<Playlist>;
      return (
        typeof candidate.id === 'string' &&
        typeof candidate.name === 'string' &&
        Array.isArray(candidate.trackIds)
      );
    })
    .map((playlist) => ({
      ...playlist,
      description: typeof playlist.description === 'string' ? playlist.description : '',
      trackIds: playlist.trackIds.filter((id): id is string => typeof id === 'string'),
      createdAt: Number(playlist.createdAt) || Date.now(),
      updatedAt: Number(playlist.updatedAt) || Date.now(),
      tone: Number(playlist.tone) || 0,
    }));
}

export function savePlaylists(playlists: Playlist[]): void {
  writeJSON(PLAYLISTS_KEY, playlists);
}

export function loadLiked(): string[] {
  const value = readJSON<unknown>(LIKED_KEY, []);
  if (!Array.isArray(value)) return [];
  return value.filter((id): id is string => typeof id === 'string');
}

export function saveLiked(liked: string[]): void {
  writeJSON(LIKED_KEY, liked);
}

export interface AppSettings {
  offlineSim: boolean;
}

export function loadSettings(): AppSettings {
  const value = readJSON<Partial<AppSettings>>(SETTINGS_KEY, {});
  return { offlineSim: Boolean(value.offlineSim) };
}

export function saveSettings(settings: AppSettings): void {
  writeJSON(SETTINGS_KEY, settings);
}

export interface PersistedPlayer {
  trackId: string | null;
  queueIds: string[];
  order: string[];
  orderIndex: number;
  position: number;
  volume: number;
  shuffle: boolean;
  repeat: 'off' | 'all' | 'one';
}

export function loadPlayerState(): PersistedPlayer | null {
  const value = readJSON<Partial<PersistedPlayer> | null>(PLAYER_KEY, null);
  if (!value || typeof value !== 'object') return null;
  if (!Array.isArray(value.order) || !Array.isArray(value.queueIds)) return null;
  const repeat = value.repeat === 'all' || value.repeat === 'one' ? value.repeat : 'off';
  return {
    trackId: typeof value.trackId === 'string' ? value.trackId : null,
    queueIds: value.queueIds.filter((id): id is string => typeof id === 'string'),
    order: value.order.filter((id): id is string => typeof id === 'string'),
    orderIndex: Number(value.orderIndex) || 0,
    position: Number(value.position) || 0,
    volume: typeof value.volume === 'number' ? Math.min(1, Math.max(0, value.volume)) : 0.8,
    shuffle: Boolean(value.shuffle),
    repeat,
  };
}

export function savePlayerState(state: PersistedPlayer): void {
  writeJSON(PLAYER_KEY, state);
}

const TOMBSTONES_KEY = 'vnmusic.tombstones.v1';

export interface Tombstones {
  trackIds: string[];
  playlistIds: string[];
}

export function loadTombstones(): Tombstones {
  const value = readJSON<Partial<Tombstones>>(TOMBSTONES_KEY, {});
  return {
    trackIds: Array.isArray(value.trackIds)
      ? value.trackIds.filter((id): id is string => typeof id === 'string')
      : [],
    playlistIds: Array.isArray(value.playlistIds)
      ? value.playlistIds.filter((id): id is string => typeof id === 'string')
      : [],
  };
}

export function saveTombstones(tombstones: Tombstones): void {
  writeJSON(TOMBSTONES_KEY, tombstones);
}
