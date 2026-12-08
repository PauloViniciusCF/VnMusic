import type { AudioTags } from '../types';

const latin1 = new TextDecoder('iso-8859-1');
const utf8 = new TextDecoder('utf-8');
const utf16le = new TextDecoder('utf-16le');
const utf16be = new TextDecoder('utf-16be');

const AUDIO_EXTENSIONS = /\.(mp3|m4a|mp4|aac|flac|wav|ogg|oga|opus|webm|wma|aiff?|alac)$/i;

export function isAudioFile(file: File): boolean {
  return file.type.startsWith('audio/') || AUDIO_EXTENSIONS.test(file.name);
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  );
}

function readUint32LE(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset] |
      (bytes[offset + 1] << 8) |
      (bytes[offset + 2] << 16) |
      (bytes[offset + 3] << 24)) >>>
    0
  );
}

function readSynchsafe(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] & 0x7f) << 21) |
    ((bytes[offset + 1] & 0x7f) << 14) |
    ((bytes[offset + 2] & 0x7f) << 7) |
    (bytes[offset + 3] & 0x7f)
  );
}

function decodeText(bytes: Uint8Array, encoding: number): string {
  if (!bytes.length) return '';
  switch (encoding) {
    case 0:
      return latin1.decode(bytes);
    case 1: {
      if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
        return utf16le.decode(bytes.subarray(2));
      }
      if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
        return utf16be.decode(bytes.subarray(2));
      }
      return utf16le.decode(bytes);
    }
    case 2:
      return utf16be.decode(bytes);
    case 3:
      return utf8.decode(bytes);
    default:
      return latin1.decode(bytes);
  }
}

function cleanText(value: string): string {
  return value
    .split('\0')
    .map((part) => part.trim())
    .filter(Boolean)
    .join(', ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** Preserva as quebras de linha das letras (ao contrário de `cleanText`). */
function normalizeLyricText(value: string): string {
  return value
    .replace(/\r\n?/g, '\n')
    .replace(/\0/g, '')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function terminatorLength(encoding: number): number {
  return encoding === 1 || encoding === 2 ? 2 : 1;
}

/** Índice do terminador (zero) a partir de `start`, conforme a codificação. */
function findTerminator(bytes: Uint8Array, start: number, encoding: number): number {
  if (encoding === 1 || encoding === 2) {
    for (let i = start; i + 1 < bytes.length; i += 2) {
      if (bytes[i] === 0 && bytes[i + 1] === 0) return i;
    }
    return -1;
  }
  for (let i = start; i < bytes.length; i += 1) {
    if (bytes[i] === 0) return i;
  }
  return -1;
}

function formatLrcTimestamp(milliseconds: number): string {
  const centiseconds = Math.max(0, Math.round(milliseconds / 10));
  const seconds = Math.floor(centiseconds / 100);
  const minutes = Math.floor(seconds / 60);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(minutes)}:${pad(seconds % 60)}.${pad(centiseconds % 100)}`;
}

/** USLT: letra não sincronizada (pode já conter timestamps LRC). */
function parseUsltFrame(frame: Uint8Array): string | undefined {
  if (frame.length < 5) return undefined;
  const encoding = frame[0];
  if (encoding > 3) return undefined;
  const descriptorEnd = findTerminator(frame, 4, encoding);
  const start =
    descriptorEnd < 0 ? frame.length : descriptorEnd + terminatorLength(encoding);
  const text = normalizeLyricText(decodeText(frame.subarray(start), encoding));
  return text || undefined;
}

/** SYLT: letra sincronizada por timestamps; convertida para LRC. */
function parseSyltFrame(frame: Uint8Array): string | undefined {
  if (frame.length < 7) return undefined;
  const encoding = frame[0];
  if (encoding > 3) return undefined;
  const timestampFormat = frame[4];
  // 1 = frames MPEG (não convertemos com fiabilidade); 2 = milissegundos.
  if (timestampFormat !== 2) return undefined;

  const descriptorEnd = findTerminator(frame, 6, encoding);
  let offset = descriptorEnd < 0 ? frame.length : descriptorEnd + terminatorLength(encoding);
  const lines: string[] = [];

  while (offset + 1 < frame.length) {
    const textEnd = findTerminator(frame, offset, encoding);
    if (textEnd < 0) break;
    const text = normalizeLyricText(decodeText(frame.subarray(offset, textEnd), encoding));
    offset = textEnd + terminatorLength(encoding);
    if (offset + 4 > frame.length) break;
    const milliseconds = readUint32BE(frame, offset);
    offset += 4;
    if (!text) continue;
    lines.push(`[${formatLrcTimestamp(milliseconds)}] ${text}`);
  }

  return lines.length ? lines.join('\n') : undefined;
}

/** TXXX com descrição "LYRICS" (usado por alguns editores). */
function parseTxxxLyrics(frame: Uint8Array): string | undefined {
  if (frame.length < 2) return undefined;
  const encoding = frame[0];
  if (encoding > 3) return undefined;
  const descriptionEnd = findTerminator(frame, 1, encoding);
  if (descriptionEnd < 0) return undefined;
  const description = decodeText(frame.subarray(1, descriptionEnd), encoding)
    .trim()
    .toLowerCase();
  if (!/^(lyrics|unsynced ?lyrics|synced ?lyrics|uslt)$/.test(description)) return undefined;
  const text = normalizeLyricText(
    decodeText(frame.subarray(descriptionEnd + terminatorLength(encoding)), encoding)
  );
  return text || undefined;
}

function decodeLatin1(bytes: Uint8Array): string {
  return latin1.decode(bytes);
}

function deUnsync(bytes: Uint8Array): Uint8Array {
  const output = new Uint8Array(bytes.length);
  let write = 0;
  for (let read = 0; read < bytes.length; read += 1) {
    output[write] = bytes[read];
    write += 1;
    if (bytes[read] === 0xff && bytes[read + 1] === 0x00) {
      read += 1;
    }
  }
  return output.subarray(0, write);
}

function sniffImageType(bytes: Uint8Array): string | undefined {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return 'image/png';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38
  ) {
    return 'image/gif';
  }
  return undefined;
}

function makeCoverBlob(bytes: Uint8Array, declaredMime: string): Blob | undefined {
  if (bytes.length < 64) return undefined;
  const sniffed = sniffImageType(bytes);
  let mime = sniffed;
  if (!mime && declaredMime.startsWith('image/')) {
    mime = declaredMime === 'image/jpg' ? 'image/jpeg' : declaredMime;
  }
  if (!mime) return undefined;
  return new Blob([bytes.slice()], { type: mime });
}

/* ------------------------------------------------------------------------ */
/* ID3v2                                                                     */
/* ------------------------------------------------------------------------ */

function parseApicFrame(frame: Uint8Array): Blob | undefined {
  if (frame.length < 6) return undefined;
  const encoding = frame[0];
  let offset = 1;

  let mimeEnd = offset;
  while (mimeEnd < frame.length && frame[mimeEnd] !== 0) mimeEnd += 1;
  const declaredMime = decodeLatin1(frame.subarray(offset, mimeEnd)).trim().toLowerCase();
  offset = Math.min(frame.length, mimeEnd + 1);

  // Tipo de imagem (1 byte).
  offset += 1;

  // Descrição terminada em zero, largura variável conforme a codificação.
  if (encoding === 1 || encoding === 2) {
    while (offset + 1 < frame.length && !(frame[offset] === 0 && frame[offset + 1] === 0)) {
      offset += 2;
    }
    offset = Math.min(frame.length, offset + 2);
  } else {
    while (offset < frame.length && frame[offset] !== 0) offset += 1;
    offset = Math.min(frame.length, offset + 1);
  }

  return makeCoverBlob(frame.subarray(offset), declaredMime);
}

const TEXT_FRAME_MAP: Record<string, keyof AudioTags> = {
  TIT2: 'title',
  TPE1: 'artist',
  TALB: 'album',
  TPE2: 'albumArtist',
  TDRC: 'year',
  TYER: 'year',
  TRCK: 'trackNumber',
};

const YEAR_PATTERN = /^\d{4}/;

function parseId3v2Tag(tag: Uint8Array): AudioTags | null {
  if (tag.length < 10) return null;
  if (tag[0] !== 0x49 || tag[1] !== 0x44 || tag[2] !== 0x33) return null;

  const version = tag[3];
  if (version < 3) return null; // ID3v2.2 é raro; deixamos cair no fallback.

  const flags = tag[5];
  const declaredSize = readSynchsafe(tag, 6);
  let data = tag.subarray(10, Math.min(tag.length, 10 + declaredSize));
  if (flags & 0x80) data = deUnsync(data);

  let offset = 0;
  if (flags & 0x40) {
    if (data.length < 4) return null;
    if (version === 4) {
      offset = readSynchsafe(data, 0);
    } else {
      offset = 4 + readUint32BE(data, 0);
    }
  }

  const tags: AudioTags = {};

  while (offset + 10 <= data.length) {
    const id =
      String.fromCharCode(data[offset]) +
      String.fromCharCode(data[offset + 1]) +
      String.fromCharCode(data[offset + 2]) +
      String.fromCharCode(data[offset + 3]);

    if (data[offset] === 0) break; // padding
    if (!/^[A-Z0-9]{4}$/.test(id)) break;

    const frameSize =
      version === 4 ? readSynchsafe(data, offset + 4) : readUint32BE(data, offset + 4);
    const formatFlags = data[offset + 9];
    offset += 10;

    if (frameSize <= 0 || offset + frameSize > data.length) break;

    let frame = data.subarray(offset, offset + frameSize);
    offset += frameSize;

    const compressed = version === 4 ? (formatFlags & 0x0c) !== 0 : (formatFlags & 0xc0) !== 0;
    if (compressed) continue;

    const grouping = version === 4 ? (formatFlags & 0x40) !== 0 : (formatFlags & 0x20) !== 0;
    if (grouping && frame.length > 1) frame = frame.subarray(1);

    if (version === 4) {
      if (formatFlags & 0x02) frame = deUnsync(frame);
      if (formatFlags & 0x01 && frame.length >= 4) frame = frame.subarray(4);
    }

    if (id === 'APIC') {
      if (!tags.cover) {
        const cover = parseApicFrame(frame);
        if (cover) tags.cover = cover;
      }
      continue;
    }

    if (id === 'USLT' || id === 'SYLT' || id === 'TXXX') {
      if (!tags.lyrics) {
        const lyrics =
          id === 'USLT'
            ? parseUsltFrame(frame)
            : id === 'SYLT'
              ? parseSyltFrame(frame)
              : parseTxxxLyrics(frame);
        if (lyrics) tags.lyrics = lyrics;
      }
      continue;
    }

    const field = TEXT_FRAME_MAP[id];
    if (field && frame.length >= 2) {
      const encoding = frame[0];
      if (encoding > 3) continue;
      const value = cleanText(decodeText(frame.subarray(1), encoding));
      if (!value) continue;
      if (field === 'year') {
        const year = value.match(YEAR_PATTERN)?.[0];
        if (year && !tags.year) tags.year = year;
      } else if (!tags[field]) {
        (tags as Record<string, string>)[field] = value;
      }
    }
  }

  return tags;
}

/* ------------------------------------------------------------------------ */
/* ID3v1                                                                     */
/* ------------------------------------------------------------------------ */

function parseId3v1(tag: Uint8Array): AudioTags {
  const result: AudioTags = {};
  if (tag.length < 128) return result;
  if (tag[0] !== 0x54 || tag[1] !== 0x41 || tag[2] !== 0x47) return result; // "TAG"

  const read = (start: number, length: number) =>
    cleanText(decodeLatin1(tag.subarray(start, start + length)));

  const title = read(3, 30);
  const artist = read(33, 30);
  const album = read(63, 30);
  const year = read(93, 4);
  if (title) result.title = title;
  if (artist) result.artist = artist;
  if (album) result.album = album;
  if (/^\d{4}$/.test(year)) result.year = year;
  return result;
}

/* ------------------------------------------------------------------------ */
/* FLAC (Vorbis comments + PICTURE)                                          */
/* ------------------------------------------------------------------------ */

function parseVorbisComments(block: Uint8Array, tags: AudioTags): void {
  let offset = 0;
  if (offset + 4 > block.length) return;
  const vendorLength = readUint32LE(block, offset);
  offset += 4 + vendorLength;
  if (offset + 4 > block.length) return;
  const count = readUint32LE(block, offset);
  offset += 4;

  for (let i = 0; i < count && offset + 4 <= block.length; i += 1) {
    const length = readUint32LE(block, offset);
    offset += 4;
    if (offset + length > block.length) break;
    const entry = utf8.decode(block.subarray(offset, offset + length));
    offset += length;
    const separator = entry.indexOf('=');
    if (separator <= 0) continue;
    const key = entry.slice(0, separator).toUpperCase();
    const rawValue = entry.slice(separator + 1);

    if (key === 'LYRICS' || key === 'UNSYNCEDLYRICS' || key === 'SYNCEDLYRICS') {
      if (!tags.lyrics) {
        const lyrics = normalizeLyricText(rawValue);
        if (lyrics) tags.lyrics = lyrics;
      }
      continue;
    }

    const value = cleanText(rawValue);
    if (!value) continue;

    switch (key) {
      case 'TITLE':
        tags.title ??= value;
        break;
      case 'ARTIST':
        tags.artist ??= value;
        break;
      case 'ALBUM':
        tags.album ??= value;
        break;
      case 'ALBUMARTIST':
        tags.albumArtist ??= value;
        break;
      case 'DATE':
      case 'YEAR': {
        const year = value.match(YEAR_PATTERN)?.[0];
        if (year) tags.year ??= year;
        break;
      }
      case 'TRACKNUMBER':
        tags.trackNumber ??= value;
        break;
      default:
        break;
    }
  }
}

function parseFlacPicture(block: Uint8Array): Blob | undefined {
  let offset = 0;
  const readNext = (): number => {
    if (offset + 4 > block.length) return -1;
    const value = readUint32BE(block, offset);
    offset += 4;
    return value;
  };

  const type = readNext();
  const mimeLength = readNext();
  if (type < 0 || mimeLength < 0 || offset + mimeLength > block.length) return undefined;
  const mime = decodeLatin1(block.subarray(offset, offset + mimeLength)).toLowerCase();
  offset += mimeLength;

  const descriptionLength = readNext();
  if (descriptionLength < 0 || offset + descriptionLength > block.length) return undefined;
  offset += descriptionLength;

  // width, height, depth, colors
  for (let i = 0; i < 4; i += 1) {
    if (readNext() < 0) return undefined;
  }

  const dataLength = readNext();
  if (dataLength <= 0 || offset + dataLength > block.length) return undefined;
  return makeCoverBlob(block.subarray(offset, offset + dataLength), mime);
}

function parseFlac(bytes: Uint8Array): AudioTags | null {
  if (
    bytes.length < 8 ||
    bytes[0] !== 0x66 ||
    bytes[1] !== 0x4c ||
    bytes[2] !== 0x61 ||
    bytes[3] !== 0x43
  ) {
    return null;
  }

  const tags: AudioTags = {};
  let offset = 4;

  while (offset + 4 <= bytes.length) {
    const header = bytes[offset];
    const isLast = (header & 0x80) !== 0;
    const type = header & 0x7f;
    const length = (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3];
    const start = offset + 4;
    const end = start + length;
    if (end > bytes.length) break;

    if (type === 4) parseVorbisComments(bytes.subarray(start, end), tags);
    else if (type === 6 && !tags.cover) tags.cover = parseFlacPicture(bytes.subarray(start, end));

    if (isLast) break;
    offset = end;
  }

  return tags;
}

/* ------------------------------------------------------------------------ */
/* Leitura e duração                                                         */
/* ------------------------------------------------------------------------ */

export async function readAudioTags(file: Blob & { name?: string }): Promise<AudioTags> {
  try {
    const head = new Uint8Array(await file.slice(0, 10).arrayBuffer());

    if (head.length >= 10 && head[0] === 0x49 && head[1] === 0x44 && head[2] === 0x33) {
      const declaredSize = readSynchsafe(head, 6);
      // Limite de segurança: 32 MB de tag.
      const readSize = Math.min(file.size, 10 + Math.min(declaredSize, 32 * 1024 * 1024));
      const bytes = new Uint8Array(await file.slice(0, readSize).arrayBuffer());
      const id3 = parseId3v2Tag(bytes);
      if (id3 && Object.keys(id3).length) return id3;
    }

    if (head.length >= 4 && head[0] === 0x66 && head[1] === 0x4c && head[2] === 0x61 && head[3] === 0x43) {
      const readSize = Math.min(file.size, 4 * 1024 * 1024);
      const bytes = new Uint8Array(await file.slice(0, readSize).arrayBuffer());
      const flac = parseFlac(bytes);
      if (flac && Object.keys(flac).length) return flac;
    }

    if (file.size >= 128) {
      const tail = new Uint8Array(await file.slice(file.size - 128).arrayBuffer());
      const id3v1 = parseId3v1(tail);
      if (Object.keys(id3v1).length) return id3v1;
    }
  } catch (error) {
    console.warn(`Falha ao ler metadados de ${file.name ?? 'ficheiro local'}:`, error);
  }

  return {};
}

export function probeDuration(file: Blob): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    let settled = false;

    const finish = (value: number) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      audio.removeAttribute('src');
      audio.load();
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(value) && value > 0 ? value : 0);
    };

    const timeout = window.setTimeout(() => finish(0), 20000);

    audio.preload = 'metadata';
    audio.onloadedmetadata = () => finish(audio.duration);
    audio.onerror = () => finish(0);
    audio.src = url;
  });
}
