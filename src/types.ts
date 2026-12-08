export type RepeatMode = 'off' | 'all' | 'one';

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  year?: string;
  duration: number;
  fileName: string;
  fileSize: number;
  mime: string;
  addedAt: number;
  hasCover: boolean;
  /** URL público do áudio no Supabase Storage (reprodução por streaming). */
  audioUrl?: string | null;
  /** URL público da capa no Supabase Storage. */
  coverUrl?: string | null;
  /** Verdadeiro quando os metadados estão sincronizados com o Supabase. */
  remote?: boolean;
  /**
   * Letra embutida no ficheiro (USLT/SYLT/Vorbis comments). Pode estar em
   * formato LRC sincronizado ou apenas texto simples.
   */
  lyrics?: string | null;
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  trackIds: string[];
  createdAt: number;
  updatedAt: number;
  tone: number;
  /** Verdadeiro quando a playlist já existe na nuvem. */
  remote?: boolean;
}

export type View =
  | { type: 'home' }
  | { type: 'search' }
  | { type: 'library' }
  | { type: 'settings' }
  | { type: 'liked' }
  | { type: 'playlist'; id: string };

export interface ImportProgress {
  current: number;
  total: number;
  fileName: string;
  phase: 'reading' | 'uploading' | 'saving' | 'done';
}

export interface ImportReport {
  total: number;
  added: number;
  skipped: number;
  failed: number;
  uploaded: number;
  trackIds: string[];
  errors: string[];
  warnings: string[];
}

export type CloudStatus = 'disabled' | 'idle' | 'syncing' | 'synced' | 'offline' | 'error';

export interface DownloadSummary {
  downloaded: number;
  skipped: number;
  failed: number;
}

export interface PlaylistDownloadState {
  playlistId: string;
  current: number;
  total: number;
}

export interface UploadSummary {
  uploaded: number;
  failed: number;
}

export interface StorageInfo {
  usage: number;
  quota: number;
}

export interface AudioTags {
  title?: string;
  artist?: string;
  album?: string;
  albumArtist?: string;
  year?: string;
  trackNumber?: string;
  cover?: Blob;
  /** Letra encontrada nas tags do ficheiro (LRC ou texto simples). */
  lyrics?: string;
}

export interface PlaylistFormValues {
  name: string;
  description: string;
}
