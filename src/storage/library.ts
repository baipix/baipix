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
  // An animation needs at least two frames
  if (!Array.isArray(raw) || raw.length < 2) return undefined;

  const frames: LibraryFrame[] = [];

  for (const entry of raw) {
    // One invalid frame rejects the whole animation
    if (!entry || typeof entry !== 'object') return undefined;

    const { duration, colors, runs } = entry as { duration?: unknown; colors?: unknown; runs?: unknown };
    if (!Array.isArray(colors) || !Array.isArray(runs)) return undefined;

    const rawDuration = typeof duration === 'number' ? duration : 100;
    const frameDuration = clampDuration(rawDuration);
    const pixels = decodePixels(colors, runs, pixelCount);

    frames.push({ duration: frameDuration, pixels });
  }

  return frames;
}

/** Encodes a library item for IndexedDB storage. */
export function storeLibraryItem(item: LibraryItem): StoredLibraryItem {
  const { id, kind, name, width, height, updatedAt } = item;
  const { colors, runs } = encodePixels(item.pixels);

  // Only components with at least two frames are stored as animations
  const isAnimated = kind === 'component' && item.frames && item.frames.length >= 2;

  const encodeFrame = (frame: LibraryFrame) => {
    const duration = clampDuration(frame.duration);
    return { duration, ...encodePixels(frame.pixels) };
  };

  const frames = isAnimated ? item.frames!.map(encodeFrame) : undefined;

  return {
    id,
    kind,
    name,
    width,
    height,
    colors,
    runs,
    ...(frames && { frames }),
    updatedAt,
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
