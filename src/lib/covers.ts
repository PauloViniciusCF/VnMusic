import { getCover } from './db';

/**
 * Cache de object URLs para as capas. Evita recriar URLs a cada render e
 * garante que são libertadas quando uma música é removida.
 */
const urls = new Map<string, string>();
const pending = new Map<string, Promise<string | null>>();

export function getCoverUrl(id: string): Promise<string | null> {
  const cached = urls.get(id);
  if (cached) return Promise.resolve(cached);

  const inFlight = pending.get(id);
  if (inFlight) return inFlight;

  const promise = getCover(id)
    .then((blob) => {
      if (!blob) return null;
      const url = URL.createObjectURL(blob);
      urls.set(id, url);
      return url;
    })
    .catch(() => null)
    .finally(() => {
      pending.delete(id);
    });

  pending.set(id, promise);
  return promise;
}

export function releaseCoverUrl(id: string): void {
  const url = urls.get(id);
  if (url) {
    URL.revokeObjectURL(url);
    urls.delete(id);
  }
}

export function releaseAllCovers(): void {
  for (const url of urls.values()) {
    URL.revokeObjectURL(url);
  }
  urls.clear();
}

export function hasCachedCover(id: string): boolean {
  return urls.has(id);
}
