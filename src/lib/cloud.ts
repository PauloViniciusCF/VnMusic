import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import type { Playlist, Track } from '../types';
import { supabase } from './supabase';
import { isCloudinaryConfigured, uploadToCloudinary } from './cloudinary';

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
  lyrics?: string | null;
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
    lyrics: typeof row.lyrics === 'string' && row.lyrics.trim() ? row.lyrics : undefined,
  };
}

function trackToRow(track: Track): TrackRow {
  const row: TrackRow = {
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

  // Só envia a letra quando existe, para continuar compatível com projetos
  // Supabase que ainda não tenham a coluna `lyrics`.
  if (track.lyrics?.trim()) row.lyrics = track.lyrics;

  return row;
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

export interface UploadedAssets {
  audioUrl: string;
  coverUrl: string | null;
}

/**
 * Envia o áudio e a capa para o Cloudinary (upload unsigned) e devolve os
 * `secure_url` públicos. O Supabase fica responsável apenas pelos metadados.
 */
export async function uploadTrackAssets(
  track: Track,
  audio: Blob,
  cover: Blob | null
): Promise<UploadedAssets> {
  if (!isCloudinaryConfigured) {
    throw new Error('O Cloudinary não está configurado.');
  }

  const audioResult = await uploadToCloudinary(audio, {
    folder: 'vnmusic',
    publicId: `${track.id}/audio`,
    resourceType: 'auto',
  });

  let coverUrl: string | null = null;
  if (cover) {
    try {
      const coverResult = await uploadToCloudinary(cover, {
        folder: 'vnmusic',
        publicId: `${track.id}/cover`,
        resourceType: 'image',
      });
      coverUrl = coverResult.secureUrl;
    } catch (cause) {
      console.warn('Falha ao enviar a capa para o Cloudinary:', cause);
    }
  }

  return { audioUrl: audioResult.secureUrl, coverUrl };
}

export async function saveRemoteTrack(track: Track): Promise<void> {
  const row = trackToRow(track);
  let { error } = await client()
    .from(TRACKS_TABLE)
    .upsert(row, { onConflict: 'id' });

  // Compatibilidade: se a coluna `lyrics` ainda não existir no projeto
  // Supabase, guarda os metadados sem a letra em vez de falhar por completo.
  if (error && row.lyrics && /lyrics/i.test(error.message)) {
    const fallback = { ...row };
    delete fallback.lyrics;
    ({ error } = await client().from(TRACKS_TABLE).upsert(fallback, { onConflict: 'id' }));
  }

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

/**
 * Remove os metadados de uma música na nuvem.
 * Os ficheiros no Cloudinary não são apagados do cliente (upload unsigned não
 * permite eliminação); ficam órfãos até limpeza manual, se necessário.
 */
export async function deleteRemoteTrack(id: string): Promise<void> {
  const { error } = await client().from(TRACKS_TABLE).delete().eq('id', id);
  if (error) throw new Error(`Falha ao eliminar a música na nuvem: ${error.message}`);
}

/** Apaga todos os metadados da nuvem (usado pelo "Apagar tudo"). */
export async function deleteAllRemoteData(): Promise<void> {
  const c = client();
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
