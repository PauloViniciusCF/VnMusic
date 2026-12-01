/** Gradientes usados nas capas de playlists (sempre em tons de azul). */
export const PLAYLIST_TONES = [
  'from-blue-600 via-blue-500 to-cyan-400',
  'from-indigo-600 via-blue-500 to-sky-400',
  'from-sky-500 via-blue-600 to-indigo-700',
  'from-cyan-500 via-sky-500 to-blue-700',
  'from-blue-800 via-blue-600 to-cyan-500',
  'from-violet-600 via-indigo-500 to-blue-500',
] as const;

export function toneClass(tone: number): string {
  const index = ((tone % PLAYLIST_TONES.length) + PLAYLIST_TONES.length) % PLAYLIST_TONES.length;
  return PLAYLIST_TONES[index];
}

/** Gradiente determinístico para capas em falta. */
const COVER_FALLBACKS = [
  'from-blue-700/80 via-blue-600/60 to-cyan-500/50',
  'from-indigo-700/80 via-blue-700/60 to-sky-500/50',
  'from-sky-700/80 via-blue-600/60 to-cyan-400/40',
  'from-cyan-700/80 via-sky-700/60 to-blue-600/50',
  'from-blue-900/80 via-indigo-700/60 to-blue-500/50',
];

export function coverFallback(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return COVER_FALLBACKS[hash % COVER_FALLBACKS.length];
}
