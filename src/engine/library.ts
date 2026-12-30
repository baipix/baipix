import { isMaster } from './components';
import { MAX_SIZE, newId, type Layer, type PixelDoc } from './document';
import { activeFrame, celOf, clampDuration, DEFAULT_DURATION, frameCount } from './frames';
import type { Rect } from './math';
import { extractBlock, pixelBounds } from './region';
import { clipSelection, maskBlock, type Selection } from './selection';

/** Kinds of reusable assets kept in the shared browser library. */
export const LIBRARY_KINDS = ['sprite', 'tile', 'component'] as const;

export type LibraryKind = (typeof LIBRARY_KINDS)[number];

/** Kinds created from a flat pixel selection or layer. */
export type FlatLibraryKind = 'sprite' | 'tile';

export const MAX_LIBRARY_NAME = 120;
export const MAX_LIBRARY_ITEM_SIZE = MAX_SIZE;

/** One frame of an animated library component. */
export interface LibraryFrame {
  duration: number;
  pixels: Uint32Array;
}

/** A reusable asset shared across every file in this browser. */
export interface LibraryItem {
  id: string;
  kind: LibraryKind;
  name: string;
  width: number;
  height: number;
  /** The shown / static image of the item (width * height). */
  pixels: Uint32Array;
  /** Animation frames for components with 2+ frames, keeping each duration in ms. */
  frames?: LibraryFrame[];
  updatedAt: number;
}

/** Tombstone metadata recorded when a library item is deleted. */
export interface LibraryDeletion {
  id: string;
  deletedAt: number;
}

/** Incremental changes reported when another tab writes or deletes library items. */
export interface LibraryChanges {
  upserted: LibraryItem[];
  removed: LibraryDeletion[];
}

interface CreateLibraryItemInput {
  id?: string;
  kind: LibraryKind;
  name: string;
  width: number;
  height: number;
  pixels: Uint32Array;
  frames?: LibraryFrame[];
  updatedAt?: number;
}

export function cleanLibraryName(raw: string, fallback: string): string {
  const name = raw.trim();
  return name ? name.slice(0, MAX_LIBRARY_NAME) : fallback;
}

export function hasVisiblePixels(pixels: Uint32Array): boolean {
  for (let i = 0; i < pixels.length; i++) {
    if (pixels[i] >>> 24) return true;
  }

  return false;
}

function isValidSize(width: number, height: number): boolean {
  const areIntegers = Number.isInteger(width) && Number.isInteger(height);
  const isWidthInRange = width >= 1 && width <= MAX_LIBRARY_ITEM_SIZE;
  const isHeightInRange = height >= 1 && height <= MAX_LIBRARY_ITEM_SIZE;

  return areIntegers && isWidthInRange && isHeightInRange;
}

function copyRect(source: Uint32Array, sourceWidth: number, sourceHeight: number, rect: Rect): Uint32Array {
  // Pixels outside the source stay 0
  const result = new Uint32Array(rect.w * rect.h);

  for (let y = 0; y < rect.h; y++) {
    const sourceY = rect.y + y;
    if (sourceY < 0 || sourceY >= sourceHeight) continue;

    for (let x = 0; x < rect.w; x++) {
      const sourceX = rect.x + x;
      if (sourceX < 0 || sourceX >= sourceWidth) continue;

      const sourceIndex = sourceY * sourceWidth + sourceX;
      const resultIndex = y * rect.w + x;

      result[resultIndex] = source[sourceIndex];
    }
  }

  return result;
}

function cleanFrames(frames: LibraryFrame[] | undefined, pixelCount: number): LibraryFrame[] | undefined {
  // An animation needs at least two frames
  if (!frames || frames.length < 2) return undefined;

  const cleanedFrames: LibraryFrame[] = [];

  for (const frame of frames) {
    // One frame of the wrong size rejects the whole animation
    if (frame.pixels.length !== pixelCount) return undefined;

    const duration = clampDuration(frame.duration);
    const pixels = frame.pixels.slice();

    cleanedFrames.push({ duration, pixels });
  }

  return cleanedFrames;
}

/** Builds a validated library item with copied pixel buffers, or null when invalid. */
export function createLibraryItem(input: CreateLibraryItemInput): LibraryItem | null {
  const { kind, width, height } = input;

  if (!LIBRARY_KINDS.includes(kind)) return null;
  if (!isValidSize(width, height)) return null;

  const pixelCount = width * height;
  if (input.pixels.length !== pixelCount) return null;

  // Defaults for missing or invalid values
  const name = cleanLibraryName(input.name, 'Item');

  const trimmedId = input.id?.trim();
  const id = trimmedId || newId('lib');

  const hasValidDate = typeof input.updatedAt === 'number' && Number.isFinite(input.updatedAt);
  const updatedAt = hasValidDate ? (input.updatedAt as number) : Date.now();

  // Only components can be animated
  const frames = kind === 'component' ? cleanFrames(input.frames, pixelCount) : undefined;
  const pixels = input.pixels.slice();

  return {
    id,
    kind,
    name,
    width,
    height,
    pixels,
    ...(frames && { frames }),
    updatedAt,
  };
}

/** Extracts a trimmed sprite or tile from a layer within the active selection. */
export function libraryItemFromSelection(
  doc: PixelDoc,
  layer: Layer | undefined,
  selection: Selection | null,
  kind: FlatLibraryKind,
  name: string,
  updatedAt?: number,
): LibraryItem | null {
  if (!layer || !selection) return null;

  const rect = clipSelection(selection, doc.width, doc.height);
  if (!rect) return null;

  // Take only the selected pixels from the layer
  const selectedBlock = extractBlock(layer.pixels, doc.width, doc.height, rect);
  const maskedBlock = maskBlock(selectedBlock, rect);

  // Keep the full selection bounds for tiles, including transparent pixels.
  const bounds = pixelBounds(maskedBlock.pixels, maskedBlock.width, maskedBlock.height);
  if (!bounds) return null;

  // Tiles keep their empty space, so they're not trimmed
  if (kind === 'tile') {
    const { width, height, pixels } = maskedBlock;
    return createLibraryItem({ kind, name, width, height, pixels, updatedAt });
  }

  // Sprites are trimmed to their visible pixel bounds.
  const { pixels, width, height } = extractBlock(
    maskedBlock.pixels,
    maskedBlock.width,
    maskedBlock.height,
    bounds,
  );

  return createLibraryItem({ kind, name, width, height, pixels, updatedAt });
}

/** Extracts a trimmed sprite or tile from a full layer. */
export function libraryItemFromLayer(
  doc: PixelDoc,
  layer: Layer | undefined,
  kind: FlatLibraryKind,
  name: string,
  updatedAt?: number,
): LibraryItem | null {
  if (!layer) return null;

  // Keep empty layers out of the library.
  const bounds = pixelBounds(layer.pixels, doc.width, doc.height);
  if (!bounds) return null;

  // Tiles keep the full canvas dimensions, including transparent pixels.
  if (kind === 'tile') {
    const { width, height } = doc;
    const { pixels } = layer;

    return createLibraryItem({ kind, name, width, height, pixels, updatedAt });
  }

  // Sprites are trimmed to their visible pixel bounds.
  const { pixels, width, height } = extractBlock(layer.pixels, doc.width, doc.height, bounds);

  return createLibraryItem({ kind, name, width, height, pixels, updatedAt });
}

/**
 * Extracts a master component at its exact frame size, preserving all animation frames and their
 * durations.
 */
export function libraryItemFromComponent(
  doc: PixelDoc,
  layer: Layer | undefined,
  name: string,
  updatedAt?: number,
): LibraryItem | null {
  if (!layer || !isMaster(layer)) return null;

  const componentRect = layer.component!;
  const { w: width, h: height } = componentRect;

  if (!isValidSize(width, height)) return null;

  // Static image: the frame currently shown
  const currentCel = celOf(doc, layer, activeFrame(doc));
  const pixels = copyRect(currentCel.pixels, doc.width, doc.height, componentRect);

  // Animation: only when there are at least two frames
  const totalFrames = frameCount(doc);
  let frames: LibraryFrame[] | undefined;

  if (totalFrames >= 2) {
    frames = [];

    for (let frameIndex = 0; frameIndex < totalFrames; frameIndex++) {
      const cel = celOf(doc, layer, frameIndex);
      const savedDuration = doc.frames?.[frameIndex]?.duration;
      const duration = clampDuration(savedDuration ?? DEFAULT_DURATION);
      const framePixels = copyRect(cel.pixels, doc.width, doc.height, componentRect);

      frames.push({ duration, pixels: framePixels });
    }
  }

  return createLibraryItem({ kind: 'component', name, width, height, pixels, frames, updatedAt });
}

/** Renames an item in the list, bumping `updatedAt` so storage and other tabs pick it up. */
export function renameLibraryItems(
  items: LibraryItem[],
  id: string,
  rawName: string,
  updatedAt = Date.now(),
): { items: LibraryItem[]; changed: boolean } {
  const unchanged = { items, changed: false };

  const index = items.findIndex((item) => item.id === id);
  if (index < 0) return unchanged;

  const item = items[index];
  const name = cleanLibraryName(rawName, item.name);
  if (name === item.name) return unchanged;

  // The new date must be later than the previous one
  const newUpdatedAt = Math.max(updatedAt, item.updatedAt + 1);
  const renamedItem = { ...item, name, updatedAt: newUpdatedAt };

  // Copy the list so the original stays untouched
  const renamedItems = items.slice();
  renamedItems[index] = renamedItem;

  return { items: renamedItems, changed: true };
}

/**
 * Removes an item by id from the list and returns a deletion timestamp newer than the removed
 * version so concurrent edits in another tab can be resolved deterministically.
 */
export function removeLibraryItem(
  items: LibraryItem[],
  id: string,
  deletedAt = Date.now(),
): { items: LibraryItem[]; changed: boolean; deletion?: LibraryDeletion } {
  const existing = items.find((item) => item.id === id);
  if (!existing) return { items, changed: false };

  const remainingItems = items.filter((item) => item.id !== id);
  const deletion: LibraryDeletion = {
    id,
    deletedAt: Math.max(deletedAt, existing.updatedAt + 1),
  };

  return { items: remainingItems, changed: true, deletion };
}

function samePixels(a: Uint32Array, b: Uint32Array): boolean {
  if (a.length !== b.length) return false;
  return a.every((pixel, index) => pixel === b[index]);
}

function sameLibraryItem(a: LibraryItem, b: LibraryItem): boolean {
  // Metadata
  if (a.updatedAt !== b.updatedAt) return false;
  if (a.kind !== b.kind || a.name !== b.name) return false;

  // Image
  if (a.width !== b.width || a.height !== b.height) return false;
  if (!samePixels(a.pixels, b.pixels)) return false;

  // Animation: missing frames count as an empty list
  const framesA = a.frames ?? [];
  const framesB = b.frames ?? [];
  if (framesA.length !== framesB.length) return false;

  for (let i = 0; i < framesA.length; i++) {
    const frameA = framesA[i];
    const frameB = framesB[i];

    if (frameA.duration !== frameB.duration) return false;
    if (!samePixels(frameA.pixels, frameB.pixels)) return false;
  }

  return true;
}

/**
 * Merges additions, updates and deletions reported from another tab using last-write-wins:
 * - For live items, strictly newer `updatedAt` wins; on a tie, the canonical version from storage
 *   wins so every tab converges to the first committed write.
 * - A local edit wins over a deletion only when `updatedAt > deletedAt`.
 * - A deletion wins when newer than the item or on a tie (`deletedAt >= updatedAt`).
 */
export function mergeLibraryChanges(
  current: LibraryItem[],
  changes: LibraryChanges,
): { items: LibraryItem[]; changed: boolean } {
  const { upserted, removed } = changes;
  const unchanged = { items: current, changed: false };

  if (!upserted.length && !removed.length) return unchanged;

  const itemsById = new Map<string, LibraryItem>();
  let hasChanges = false;

  for (const item of current) {
    itemsById.set(item.id, item);
  }

  // Additions and updates: newer version wins; on a timestamp tie, accept storage's canonical version
  for (const incoming of upserted) {
    const existing = itemsById.get(incoming.id);
    if (existing && existing.updatedAt > incoming.updatedAt) continue;
    if (existing && sameLibraryItem(existing, incoming)) continue;

    itemsById.set(incoming.id, incoming);
    hasChanges = true;
  }

  // Deletions: win over older versions and ties, lose to newer edits
  for (const deletion of removed) {
    const existing = itemsById.get(deletion.id);
    if (!existing) continue;

    const isLocalNewer = existing.updatedAt > deletion.deletedAt;
    if (isLocalNewer) continue;

    itemsById.delete(deletion.id);
    hasChanges = true;
  }

  if (!hasChanges) return unchanged;

  // Newest first
  const items = Array.from(itemsById.values());
  items.sort((a, b) => b.updatedAt - a.updatedAt);

  return { items, changed: true };
}
