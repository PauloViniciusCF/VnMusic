import type { Track } from '../types';

const DB_NAME = 'vnmusic';
const DB_VERSION = 1;
const TRACKS = 'tracks';
const AUDIO = 'audio';
const COVERS = 'covers';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB não está disponível neste navegador.'));
  }

  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(TRACKS)) {
          db.createObjectStore(TRACKS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(AUDIO)) {
          db.createObjectStore(AUDIO, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(COVERS)) {
          db.createObjectStore(COVERS, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };
      request.onerror = () => {
        dbPromise = null;
        reject(request.error ?? new Error('Não foi possível abrir a base de dados local.'));
      };
      request.onblocked = () => {
        reject(new Error('A base de dados local está bloqueada por outra aba.'));
      };
    });
  }

  return dbPromise;
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Falha na base de dados local.'));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error('Transação cancelada.'));
    transaction.onerror = () => reject(transaction.error ?? new Error('Falha na transação.'));
  });
}

export async function getAllTracks(): Promise<Track[]> {
  const db = await openDB();
  const store = db.transaction(TRACKS, 'readonly').objectStore(TRACKS);
  const result = await requestToPromise(store.getAll() as IDBRequest<Track[]>);
  return result;
}

export async function putTrack(track: Track, audio: Blob, cover: Blob | null): Promise<void> {
  const db = await openDB();
  const transaction = db.transaction([TRACKS, AUDIO, COVERS], 'readwrite');
  transaction.objectStore(TRACKS).put(track);
  transaction.objectStore(AUDIO).put({ id: track.id, blob: audio });
  if (cover) {
    transaction.objectStore(COVERS).put({ id: track.id, blob: cover });
  }
  await transactionDone(transaction);
}

/** Guarda apenas os metadados (músicas que ficam na nuvem). */
export async function putTrackMeta(track: Track): Promise<void> {
  const db = await openDB();
  const transaction = db.transaction(TRACKS, 'readwrite');
  transaction.objectStore(TRACKS).put(track);
  await transactionDone(transaction);
}

/** Guarda os metadados de várias músicas numa única transação. */
export async function putTracksMeta(tracks: Track[]): Promise<void> {
  if (!tracks.length) return;
  const db = await openDB();
  const transaction = db.transaction(TRACKS, 'readwrite');
  const store = transaction.objectStore(TRACKS);
  for (const track of tracks) store.put(track);
  await transactionDone(transaction);
}

export async function putAudio(id: string, blob: Blob): Promise<void> {
  const db = await openDB();
  const transaction = db.transaction(AUDIO, 'readwrite');
  transaction.objectStore(AUDIO).put({ id, blob });
  await transactionDone(transaction);
}

export async function putCover(id: string, blob: Blob): Promise<void> {
  const db = await openDB();
  const transaction = db.transaction(COVERS, 'readwrite');
  transaction.objectStore(COVERS).put({ id, blob });
  await transactionDone(transaction);
}

export async function deleteAudio(id: string): Promise<void> {
  const db = await openDB();
  const transaction = db.transaction(AUDIO, 'readwrite');
  transaction.objectStore(AUDIO).delete(id);
  await transactionDone(transaction);
}

/** Devolve os ids com áudio guardado localmente, sem carregar os blobs. */
export async function getLocalAudioIds(): Promise<Set<string>> {
  const db = await openDB();
  const store = db.transaction(AUDIO, 'readonly').objectStore(AUDIO);
  const keys = await requestToPromise(store.getAllKeys() as IDBRequest<IDBValidKey[]>);
  return new Set(keys.map((key) => String(key)));
}

export async function getAudio(id: string): Promise<Blob | undefined> {
  const db = await openDB();
  const store = db.transaction(AUDIO, 'readonly').objectStore(AUDIO);
  const result = await requestToPromise(
    store.get(id) as IDBRequest<{ id: string; blob: Blob } | undefined>
  );
  return result?.blob;
}

export async function getCover(id: string): Promise<Blob | undefined> {
  const db = await openDB();
  const store = db.transaction(COVERS, 'readonly').objectStore(COVERS);
  const result = await requestToPromise(
    store.get(id) as IDBRequest<{ id: string; blob: Blob } | undefined>
  );
  return result?.blob;
}

export async function deleteTracks(ids: string[]): Promise<void> {
  if (!ids.length) return;
  const db = await openDB();
  const transaction = db.transaction([TRACKS, AUDIO, COVERS], 'readwrite');
  const tracks = transaction.objectStore(TRACKS);
  const audio = transaction.objectStore(AUDIO);
  const covers = transaction.objectStore(COVERS);
  for (const id of ids) {
    tracks.delete(id);
    audio.delete(id);
    covers.delete(id);
  }
  await transactionDone(transaction);
}

export async function clearAll(): Promise<void> {
  const db = await openDB();
  const transaction = db.transaction([TRACKS, AUDIO, COVERS], 'readwrite');
  transaction.objectStore(TRACKS).clear();
  transaction.objectStore(AUDIO).clear();
  transaction.objectStore(COVERS).clear();
  await transactionDone(transaction);
}
