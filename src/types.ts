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
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  trackIds: string[];
  createdAt: number;
  updatedAt: number;
  tone: number;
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
  phase: 'reading' | 'saving' | 'done';
}

export interface ImportReport {
  total: number;
  added: number;
  skipped: number;
  failed: number;
  trackIds: string[];
  errors: string[];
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
}

export interface PlaylistFormValues {
  name: string;
  description: string;
}
