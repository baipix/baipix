import { clampDuration } from '../engine/frames';
import {
  cleanLibraryName,
  LIBRARY_KINDS,
  MAX_LIBRARY_ITEM_SIZE,
  type LibraryFrame,
  type LibraryItem,
  type LibraryKind,
} from '../engine/library';
import { decodePixels, encodePixels } from './fileFormat';

/** One animated frame stored in IndexedDB with indexed palette + RLE pixels. */
export interface StoredLibraryFrame {
  duration: number;
  colors: number[];
  runs: number[];
}

/** Serialized representation of a library item stored per record in IndexedDB. */
export interface StoredLibraryItem {
  id: string;
  kind: LibraryKind;
  name: string;
  width: number;
  height: number;
  colors: number[];
  runs: number[];
  frames?: StoredLibraryFrame[];
  updatedAt: number;
}

function isValidDimension(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= MAX_LIBRARY_ITEM_SIZE;
}

function readFrames(raw: unknown, pixelCount: number): LibraryFrame[] | undefined {
  if (!Array.isArray(raw) || raw.length < 2) return undefined;

  const frames: LibraryFrame[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') return undefined;
    const f = entry as { duration?: unknown; colors?: unknown; runs?: unknown };
    if (!Array.isArray(f.colors) || !Array.isArray(f.runs)) return undefined;

    const duration = typeof f.duration === 'number' ? clampDuration(f.duration) : clampDuration(100);
    frames.push({ duration, pixels: decodePixels(f.colors, f.runs, pixelCount) });
  }

  return frames;
}

/** Encodes a library item for IndexedDB storage. */
export function storeLibraryItem(item: LibraryItem): StoredLibraryItem {
  const encoded = encodePixels(item.pixels);
  const frames =
    item.kind === 'component' && item.frames && item.frames.length >= 2
      ? item.frames.map((frame) => ({
          duration: clampDuration(frame.duration),
          ...encodePixels(frame.pixels),
        }))
      : undefined;

  return {
    id: item.id,
    kind: item.kind,
    name: item.name,
    width: item.width,
    height: item.height,
    colors: encoded.colors,
    runs: encoded.runs,
    ...(frames && { frames }),
    updatedAt: item.updatedAt,
  };
}

/** Decodes a stored library item defensively so one corrupt record never affects the others. */
export function readStoredLibraryItem(raw: unknown): LibraryItem | null {
  try {
    if (!raw || typeof raw !== 'object') return null;

    const entry = raw as Partial<StoredLibraryItem>;
    if (typeof entry.id !== 'string' || !entry.id.trim()) return null;
    if (!LIBRARY_KINDS.includes(entry.kind as LibraryKind)) return null;
    if (!isValidDimension(entry.width) || !isValidDimension(entry.height)) return null;
    if (!Array.isArray(entry.colors) || !Array.isArray(entry.runs)) return null;

    const pixelCount = entry.width * entry.height;
    const pixels = decodePixels(entry.colors, entry.runs, pixelCount);
    const name = typeof entry.name === 'string' ? cleanLibraryName(entry.name, 'Item') : 'Item';
    const updatedAt =
      typeof entry.updatedAt === 'number' && Number.isFinite(entry.updatedAt) ? entry.updatedAt : 0;
    const frames = entry.kind === 'component' ? readFrames(entry.frames, pixelCount) : undefined;

    return {
      id: entry.id,
      kind: entry.kind as LibraryKind,
      name,
      width: entry.width,
      height: entry.height,
      pixels,
      ...(frames && { frames }),
      updatedAt,
    };
  } catch {
    return null;
  }
}
