// Importer for Piskel (.piskel) files (modelVersion 2, with legacy single-sheet fallback).
// Format reference: https://github.com/piskelapp/piskel/blob/master/src/js/utils/serialization/Deserializer.ts

import { createDocument, MAX_SIZE, newId, type Layer, type PixelDoc } from '../document';
import { clampDuration, createFrame, DEFAULT_DURATION, MAX_FRAMES, normalizeFrames } from '../frames';
import type { PixelBlock } from '../region';

const SUPPORTED_MODEL_VERSION = 2;
const DEFAULT_FPS = 12;
const PNG_DATA_URL_PREFIX = 'data:image/png;base64,';

export type PiskelImportErrorCode = 'unreadable' | 'canvasTooLarge' | 'tooManyFrames';

export class PiskelError extends Error {
  readonly code: PiskelImportErrorCode;
  readonly values?: Record<string, number | string>;

  constructor(code: PiskelImportErrorCode, message: string, values?: Record<string, number | string>) {
    super(message);
    this.name = 'PiskelError';
    this.code = code;
    this.values = values;
  }
}

export interface PiskelChunk {
  base64PNG: string;
  /** Column-major frame indices: layout[col][row] = frameIndex. */
  layout: number[][];
}

export interface ParsedPiskelLayer {
  name: string;
  opacity: number;
  frameCount: number;
  chunks: PiskelChunk[];
}

export interface ParsedPiskel {
  name: string;
  width: number;
  height: number;
  fps: number;
  frameDuration: number;
  frameCount: number;
  layers: ParsedPiskelLayer[];
}

export type DecodeDataUrl = (dataUrl: string) => Promise<PixelBlock>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

function clampOpacity(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 1;
  return Math.min(1, Math.max(0, value));
}

function fpsToDuration(fps: number): number {
  if (!Number.isFinite(fps) || fps <= 0) return DEFAULT_DURATION;
  return clampDuration(Math.round(1000 / fps));
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new PiskelError('unreadable', 'Piskel file is not valid JSON.');
  }
}

function parseLayout(raw: unknown): number[][] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new PiskelError('unreadable', 'Piskel chunk layout is missing or empty.');
  }

  // The first column defines the expected height
  const rowCount = Array.isArray(raw[0]) ? raw[0].length : 0;

  if (rowCount === 0) {
    throw new PiskelError('unreadable', 'Piskel chunk layout has no rows.');
  }

  const layout: number[][] = [];

  for (const column of raw) {
    if (!Array.isArray(column) || column.length !== rowCount) {
      throw new PiskelError('unreadable', 'Piskel chunk layout is not rectangular.');
    }

    const frameIndices: number[] = [];

    for (const entry of column) {
      if (typeof entry !== 'number' || !Number.isInteger(entry) || entry < 0) {
        throw new PiskelError('unreadable', 'Piskel chunk layout contains an invalid frame index.');
      }

      frameIndices.push(entry);
    }

    layout.push(frameIndices);
  }

  return layout;
}

function parseChunk(raw: unknown): PiskelChunk {
  if (!isRecord(raw)) {
    throw new PiskelError('unreadable', 'Piskel layer chunk is invalid.');
  }

  const base64PNG = raw.base64PNG;

  if (typeof base64PNG !== 'string' || !base64PNG.startsWith(PNG_DATA_URL_PREFIX)) {
    throw new PiskelError('unreadable', 'Piskel chunk is missing a PNG data URL.');
  }
  const layout = parseLayout(raw.layout);

  return { base64PNG, layout };
}

function parseLayerChunks(raw: Record<string, unknown>): PiskelChunk[] {
  if (Array.isArray(raw.chunks) && raw.chunks.length > 0) {
    return raw.chunks.map(parseChunk);
  }

  // Legacy layers store all frames side-by-side in a single base64PNG without chunks.
  if (typeof raw.base64PNG === 'string' && raw.base64PNG.startsWith(PNG_DATA_URL_PREFIX)) {
    const count = raw.frameCount;

    if (!isPositiveInteger(count)) {
      throw new PiskelError('unreadable', 'Piskel legacy layer is missing frameCount.');
    }

    const layout: number[][] = [];

    for (let i = 0; i < count; i++) {
      layout.push([i]);
    }

    return [{ base64PNG: raw.base64PNG, layout }];
  }

  throw new PiskelError('unreadable', 'Piskel layer has no chunks or base64PNG.');
}

function countFramesInChunks(chunks: PiskelChunk[]): number {
  // -1 gives a count of 0 when there are no indices
  let maxIndex = -1;

  for (const chunk of chunks) {
    for (const column of chunk.layout) {
      for (const frameIndex of column) {
        maxIndex = Math.max(maxIndex, frameIndex);
      }
    }
  }
  // Frame indices are zero-based
  return maxIndex + 1;
}

function parseLayer(rawEntry: unknown, index: number): ParsedPiskelLayer {
  const raw = typeof rawEntry === 'string' ? parseJson(rawEntry) : rawEntry;

  if (!isRecord(raw)) {
    throw new PiskelError('unreadable', 'Piskel layer entry is invalid.');
  }

  const chunks = parseLayerChunks(raw);
  const declaredCount = isPositiveInteger(raw.frameCount) ? raw.frameCount : 0;
  const frameCount = Math.max(declaredCount, countFramesInChunks(chunks));

  if (frameCount === 0) {
    throw new PiskelError('unreadable', 'Piskel layer contains no frames.');
  }

  const rawName = typeof raw.name === 'string' ? raw.name.trim() : '';
  const name = rawName || `Layer ${index + 1}`;
  const opacity = clampOpacity(raw.opacity);

  return { name, opacity, frameCount, chunks };
}

/** Parses and validates a `.piskel` JSON string without touching the DOM. */
export function parsePiskel(text: string): ParsedPiskel {
  // File structure
  const root = parseJson(text);

  if (!isRecord(root)) {
    throw new PiskelError('unreadable', 'Piskel file root must be an object.');
  }

  if (root.modelVersion !== SUPPORTED_MODEL_VERSION) {
    throw new PiskelError('unreadable', 'Unsupported Piskel model version.');
  }

  const { piskel } = root;

  if (!isRecord(piskel)) {
    throw new PiskelError('unreadable', 'Piskel file is missing the piskel object.');
  }

  // Canvas size
  const { width, height } = piskel;

  if (!isPositiveInteger(width) || !isPositiveInteger(height)) {
    throw new PiskelError('unreadable', 'Piskel dimensions are invalid.');
  }

  if (width > MAX_SIZE || height > MAX_SIZE) {
    throw new PiskelError('canvasTooLarge', 'Piskel canvas exceeds the maximum supported size.', {
      width,
      height,
      max: MAX_SIZE,
    });
  }

  // Layers and frames
  if (!Array.isArray(piskel.layers) || piskel.layers.length === 0) {
    throw new PiskelError('unreadable', 'Piskel file contains no layers.');
  }

  const layers = piskel.layers.map((entry, index) => parseLayer(entry, index));
  const frameCount = Math.max(...layers.map((layer) => layer.frameCount));

  if (frameCount > MAX_FRAMES) {
    throw new PiskelError('tooManyFrames', 'Piskel file contains too many frames.', {
      count: frameCount,
      max: MAX_FRAMES,
    });
  }

  // Metadata
  const rawName = typeof piskel.name === 'string' ? piskel.name.trim() : '';
  const name = rawName || 'Untitled';
  const fps = typeof piskel.fps === 'number' ? piskel.fps : DEFAULT_FPS;
  const frameDuration = fpsToDuration(fps);

  return { name, width, height, fps, frameDuration, frameCount, layers };
}

function sliceCell(
  sheet: PixelBlock,
  cellX: number,
  cellY: number,
  frameWidth: number,
  frameHeight: number,
): Uint32Array {
  const out = new Uint32Array(frameWidth * frameHeight);
  const startX = cellX * frameWidth;
  const startY = cellY * frameHeight;

  for (let y = 0; y < frameHeight; y++) {
    const srcOffset = (startY + y) * sheet.width + startX;
    out.set(sheet.pixels.subarray(srcOffset, srcOffset + frameWidth), y * frameWidth);
  }

  return out;
}

function extractChunkFrames(
  chunk: PiskelChunk,
  sheet: PixelBlock,
  frameWidth: number,
  frameHeight: number,
  target: Uint32Array[],
): void {
  const cols = chunk.layout.length;
  const rows = chunk.layout[0].length;
  const expectedWidth = cols * frameWidth;
  const expectedHeight = rows * frameHeight;

  if (sheet.width !== expectedWidth || sheet.height !== expectedHeight) {
    throw new PiskelError('unreadable', 'Piskel chunk image dimensions do not match its layout.');
  }

  for (let col = 0; col < cols; col++) {
    const column = chunk.layout[col];
    for (let row = 0; row < rows; row++) {
      const frameIndex = column[row];
      target[frameIndex] = sliceCell(sheet, col, row, frameWidth, frameHeight);
    }
  }
}

/** Builds a Baipix `PixelDoc` from a parsed `.piskel` and its decoded chunk images. */
export function buildPiskelDocument(parsed: ParsedPiskel, decodedChunks: PixelBlock[][]): PixelDoc {
  const { name, width, height, frameCount, frameDuration } = parsed;
  const doc = createDocument(name, width, height);
  const pixelCount = width * height;
  const isAnimated = frameCount > 1;

  const layers: Layer[] = parsed.layers.map((parsedLayer, layerIndex) => {
    const { chunks, opacity } = parsedLayer;
    const sheets = decodedChunks[layerIndex];

    if (!sheets || sheets.length !== chunks.length) {
      throw new PiskelError('unreadable', 'Decoded chunk count does not match layer definition.');
    }

    // Collect every frame of this layer from its sprite sheets
    const framePixels: Uint32Array[] = Array.from({ length: frameCount }, () => new Uint32Array(pixelCount));

    for (let i = 0; i < chunks.length; i++) {
      extractChunkFrames(chunks[i], sheets[i], width, height, framePixels);
    }

    // The first frame lives in `pixels`, so its cel is null
    const cels = isAnimated
      ? framePixels.map((pixels, frame) => (frame === 0 ? null : { pixels }))
      : undefined;

    return {
      id: newId('layer'),
      name: parsedLayer.name,
      visible: true,
      locked: false,
      opacity,
      pixels: framePixels[0],
      cels,
    };
  });

  // Layers
  doc.layers = layers;
  doc.activeLayer = layers.length - 1;
  doc.layerCounter = layers.length;

  // Animation
  if (isAnimated) {
    doc.frames = Array.from({ length: frameCount }, () => createFrame(frameDuration));
    doc.activeFrame = 0;
    normalizeFrames(doc);
  }

  return doc;
}

/** Parses a `.piskel` JSON string and decodes its chunk PNGs using the provided decoder. */
export async function fromPiskel(text: string, decodeDataUrl: DecodeDataUrl): Promise<PixelDoc> {
  const parsed = parsePiskel(text);

  const decodeLayer = ({ chunks }: ParsedPiskelLayer) =>
    Promise.all(chunks.map((chunk) => decodeDataUrl(chunk.base64PNG)));

  // All layers and their chunks are decoded in parallel
  const decodedChunks = await Promise.all(parsed.layers.map(decodeLayer));

  return buildPiskelDocument(parsed, decodedChunks);
}
