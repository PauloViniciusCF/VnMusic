import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import type { Playlist, Track } from '../types';
import { SUPABASE_BUCKET, supabase } from './supabase';

const TRACKS_TABLE = 'tracks';
const PLAYLISTS_TABLE = 'playlists';

interface TrackRow {
  id: string;
  title: string;
  artist: string;
  album: string;
  year: string | null;
  duration: number;
  file_name: string;
  file_size: number;
  mime: string;
  added_at: number;
  audio_url: string | null;
  cover_url: string | null;
  has_cover: boolean;
}

interface PlaylistRow {
  id: string;
  name: string;
  description: string;
  track_ids: string[];
  tone: number;
  created_at: number;
  updated_at: number;
}

function client() {
  if (!supabase) throw new Error('O Supabase não está configurado.');
  return supabase;
}

function rowToTrack(row: TrackRow): Track {
  return {
    id: row.id,
    title: row.title || 'Sem título',
    artist: row.artist || 'Artista desconhecido',
    album: row.album || 'Sem álbum',
    year: row.year ?? undefined,
    duration: Number(row.duration) || 0,
    fileName: row.file_name || '',
    fileSize: Number(row.file_size) || 0,
    mime: row.mime || 'audio/mpeg',
    addedAt: Number(row.added_at) || Date.now(),
    hasCover: Boolean(row.has_cover || row.cover_url),
    audioUrl: row.audio_url ?? null,
    coverUrl: row.cover_url ?? null,
    remote: true,
  };
}

function trackToRow(track: Track): TrackRow {
  return {
    id: track.id,
    title: track.title,
    artist: track.artist,
    album: track.album,
    year: track.year ?? null,
    duration: track.duration,
    file_name: track.fileName,
    file_size: track.fileSize,
    mime: track.mime,
    added_at: track.addedAt,
    audio_url: track.audioUrl ?? null,
    cover_url: track.coverUrl ?? null,
    has_cover: track.hasCover,
  };
}

function rowToPlaylist(row: PlaylistRow): Playlist {
  return {
    id: row.id,
    name: row.name || 'Nova playlist',
    description: row.description || '',
    trackIds: Array.isArray(row.track_ids)
      ? row.track_ids.filter((id): id is string => typeof id === 'string')
      : [],
    createdAt: Number(row.created_at) || Date.now(),
    updatedAt: Number(row.updated_at) || Date.now(),
    tone: Number(row.tone) || 0,
    remote: true,
  };
}

function playlistToRow(playlist: Playlist): PlaylistRow {
  return {
    id: playlist.id,
    name: playlist.name,
    description: playlist.description,
    track_ids: playlist.trackIds,
    tone: playlist.tone,
    created_at: playlist.createdAt,
    updated_at: playlist.updatedAt,
  };
}

const AUDIO_EXTENSIONS: Record<string, string> = {
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/aac': 'aac',
  'audio/flac': 'flac',
  'audio/x-flac': 'flac',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/ogg': 'ogg',
  'audio/opus': 'opus',
  'audio/webm': 'webm',
};

function audioExtension(fileName: string, mime: string): string {
  const fromName = fileName.split('.').pop()?.toLowerCase();
  if (fromName && /^[a-z0-9]{2,5}$/.test(fromName)) return fromName;
  return AUDIO_EXTENSIONS[mime] ?? 'mp3';
}

function coverExtension(type: string): string {
  if (type.includes('png')) return 'png';
  if (type.includes('webp')) return 'webp';
  if (type.includes('gif')) return 'gif';
  return 'jpg';
}

function publicUrl(path: string): string {
  const { data } = client().storage.from(SUPABASE_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

function storagePathFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const marker = `/storage/v1/object/public/${SUPABASE_BUCKET}/`;
  const index = url.indexOf(marker);
  if (index < 0) return null;
  const path = url.slice(index + marker.length).split('?')[0];
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}

export interface UploadedAssets {
  audioUrl: string;
  coverUrl: string | null;
}

/** Envia o áudio e a capa para o bucket público e devolve os URLs. */
export async function uploadTrackAssets(
  track: Track,
  audio: Blob,
  cover: Blob | null
): Promise<UploadedAssets> {
  const storage = client().storage.from(SUPABASE_BUCKET);
  const extension = audioExtension(track.fileName, track.mime);
  const audioPath = `${track.id}/audio.${extension}`;

  const audioUpload = await storage.upload(audioPath, audio, {
    contentType: track.mime || 'audio/mpeg',
    cacheControl: '31536000',
    upsert: true,
  });
  if (audioUpload.error) {
    throw new Error(`Falha ao enviar o áudio: ${audioUpload.error.message}`);
  }

  let coverUrl: string | null = null;
  if (cover) {
    const coverPath = `${track.id}/cover.${coverExtension(cover.type)}`;
    const coverUpload = await storage.upload(coverPath, cover, {
      contentType: cover.type || 'image/jpeg',
      cacheControl: '31536000',
      upsert: true,
    });
    if (coverUpload.error) {
      console.warn('Falha ao enviar a capa:', coverUpload.error.message);
    } else {
      coverUrl = publicUrl(coverPath);
    }
  }

  return { audioUrl: publicUrl(audioPath), coverUrl };
}

export async function saveRemoteTrack(track: Track): Promise<void> {
  const { error } = await client()
    .from(TRACKS_TABLE)
    .upsert(trackToRow(track), { onConflict: 'id' });
  if (error) throw new Error(`Falha ao guardar a música na nuvem: ${error.message}`);
}

export async function fetchRemoteTracks(): Promise<Track[]> {
  const { data, error } = await client()
    .from(TRACKS_TABLE)
    .select('*')
    .order('added_at', { ascending: false });
  if (error) throw new Error(`Falha ao ler as músicas da nuvem: ${error.message}`);
  return ((data ?? []) as unknown as TrackRow[]).map(rowToTrack);
}

export async function saveRemotePlaylist(playlist: Playlist): Promise<void> {
  const { error } = await client()
    .from(PLAYLISTS_TABLE)
    .upsert(playlistToRow(playlist), { onConflict: 'id' });
  if (error) throw new Error(`Falha ao guardar a playlist na nuvem: ${error.message}`);
}

export async function fetchRemotePlaylists(): Promise<Playlist[]> {
  const { data, error } = await client()
    .from(PLAYLISTS_TABLE)
    .select('*')
    .order('updated_at', { ascending: false });
  if (error) throw new Error(`Falha ao ler as playlists da nuvem: ${error.message}`);
  return ((data ?? []) as unknown as PlaylistRow[]).map(rowToPlaylist);
}

export async function deleteRemotePlaylist(id: string): Promise<void> {
  const { error } = await client().from(PLAYLISTS_TABLE).delete().eq('id', id);
  if (error) throw new Error(`Falha ao eliminar a playlist na nuvem: ${error.message}`);
}

/** Remove o áudio, a capa e os metadados de uma música na nuvem. */
export async function deleteRemoteTrack(id: string): Promise<void> {
  const storage = client().storage.from(SUPABASE_BUCKET);
  const listing = await storage.list(id);
  if (listing.data?.length) {
    const removal = await storage.remove(listing.data.map((file) => `${id}/${file.name}`));
    if (removal.error) {
      console.warn('Não foi possível remover os ficheiros da música:', removal.error.message);
    }
  }

  const { error } = await client().from(TRACKS_TABLE).delete().eq('id', id);
  if (error) throw new Error(`Falha ao eliminar a música na nuvem: ${error.message}`);
}

/** Apaga tudo o que está na nuvem (usado pelo "Apagar tudo"). */
export async function deleteAllRemoteData(): Promise<void> {
  const c = client();
  const { data, error } = await c
    .from(TRACKS_TABLE)
    .select('id, audio_url, cover_url');
  if (error) throw new Error(`Falha ao ler a biblioteca da nuvem: ${error.message}`);

  const paths = ((data ?? []) as unknown as Array<{
    id: string;
    audio_url: string | null;
    cover_url: string | null;
  }>)
    .flatMap((row) => [storagePathFromUrl(row.audio_url), storagePathFromUrl(row.cover_url)])
    .filter((path): path is string => Boolean(path));

  if (paths.length) {
    const removal = await c.storage.from(SUPABASE_BUCKET).remove(paths);
    if (removal.error) {
      console.warn('Não foi possível limpar todos os ficheiros da nuvem:', removal.error.message);
    }
  }

  const [tracksResult, playlistsResult] = await Promise.all([
    c.from(TRACKS_TABLE).delete().neq('id', ''),
    c.from(PLAYLISTS_TABLE).delete().neq('id', ''),
  ]);

  if (tracksResult.error) throw new Error(tracksResult.error.message);
  if (playlistsResult.error) throw new Error(playlistsResult.error.message);
}

export interface RemoteChangeHandlers {
  onTrackUpserted: (track: Track) => void;
  onTrackDeleted: (id: string) => void;
  onPlaylistUpserted: (playlist: Playlist) => void;
  onPlaylistDeleted: (id: string) => void;
}

/**
 * Escuta alterações feitas noutros dispositivos (Realtime do Supabase).
 * Se o Realtime não estiver ativo no projeto, a sincronização continua a
 * acontecer ao abrir a app, ao voltar a ficar online e ao focar o separador.
 */
export function subscribeToRemoteChanges(handlers: RemoteChangeHandlers): () => void {
  if (!supabase) return () => undefined;
  const c = supabase;

  const channel = c
    .channel('vnmusic-sync')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: TRACKS_TABLE },
      (payload: RealtimePostgresChangesPayload<TrackRow>) => {
        if (payload.eventType === 'DELETE') {
          const id = (payload.old as Partial<TrackRow> | null)?.id;
          if (id) handlers.onTrackDeleted(id);
          return;
        }
        const row = payload.new as TrackRow;
        if (row?.id) handlers.onTrackUpserted(rowToTrack(row));
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: PLAYLISTS_TABLE },
      (payload: RealtimePostgresChangesPayload<PlaylistRow>) => {
        if (payload.eventType === 'DELETE') {
          const id = (payload.old as Partial<PlaylistRow> | null)?.id;
          if (id) handlers.onPlaylistDeleted(id);
          return;
        }
        const row = payload.new as PlaylistRow;
        if (row?.id) handlers.onPlaylistUpserted(rowToPlaylist(row));
      }
    )
    .subscribe((status) => {
      if (status === 'CHANNEL_ERROR') {
        console.warn('Realtime do Supabase indisponível. A sincronização manual continua ativa.');
      }
    });

  return () => {
    void c.removeChannel(channel);
  };
}
