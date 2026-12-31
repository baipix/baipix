import { isBoard, MAX_SIZE, type PixelDoc } from '../engine/document';
import { OUTSIDE_MARGIN, type Outside } from '../engine/outside';
import { decodePixels, deserializeDocument, encodePixels, serializeDocument } from './fileFormat';

/**
 * A copied board on the system clipboard, so it pastes in the same file, another file, or another
 * tab: JSON like a `.baipix` file, base64 in an attribute of the clipboard's HTML, as copied layers
 * do. Other apps get the PNG and SVG that go along with it.
 */
const KIND = 'baipix-board';
const BOARD_CLIP_VERSION = 1;
const ATTRIBUTE = 'data-baipix-board';

export interface BoardClip {
  /** Which copy this is: tells an older copy left on the system clipboard from a newer one here. */
  id?: string;
  doc: PixelDoc;
}

interface EncodedOutside {
  x: number;
  y: number;
  w: number;
  h: number;
  colors: number[];
  runs: number[];
}

const MAX_OUTSIDE_SIZE = MAX_SIZE + OUTSIDE_MARGIN * 2;
const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

function encodeOutside(outside: Outside | undefined): EncodedOutside | null {
  if (!outside) return null;

  const { x, y, w, h, pixels } = outside;
  const encodedPixels = encodePixels(pixels);

  return { x, y, w, h, ...encodedPixels };
}

function decodeOutside(raw: unknown): Outside | undefined {
  if (!raw || typeof raw !== 'object') return undefined;

  const { x, y, w, h, colors, runs } = raw as Record<string, unknown>;

  // All fields are required
  if (!isFiniteNumber(x) || !isFiniteNumber(y)) return undefined;
  if (!isFiniteNumber(w) || !isFiniteNumber(h)) return undefined;
  if (!Array.isArray(colors) || !Array.isArray(runs)) return undefined;

  const width = Math.round(w);
  const height = Math.round(h);

  const isWidthInRange = width >= 1 && width <= MAX_OUTSIDE_SIZE;
  const isHeightInRange = height >= 1 && height <= MAX_OUTSIDE_SIZE;
  if (!isWidthInRange || !isHeightInRange) return undefined;

  const pixels = decodePixels(colors as number[], runs as number[], width * height);

  return { x: Math.round(x), y: Math.round(y), w: width, h: height, pixels };
}

export function encodeBoardClip(clip: BoardClip): string {
  const { id, doc } = clip;

  // `.baipix` omits off-canvas pixels, so they're stored separately
  const outside = doc.layers.map((layer) => encodeOutside(layer.outside));
  const hasOutside = outside.some(Boolean);

  const payload = {
    kind: KIND,
    version: BOARD_CLIP_VERSION,
    ...(id && { id }),
    board: serializeDocument(doc),
    ...(hasOutside && { outside }),
  };

  return JSON.stringify(payload);
}

/** A copied board back from `encodeBoardClip`'s JSON, checked like a file. Null when it isn't one. */
export function decodeBoardClip(json: string): BoardClip | null {
  try {
    const data = JSON.parse(json) as Record<string, unknown>;

    if (
      data.kind !== KIND ||
      data.version !== BOARD_CLIP_VERSION ||
      !data.board ||
      typeof data.board !== 'object'
    ) {
      return null;
    }

    // `inFile = false` detaches instances whose master is not on this board, keeping their pixels.
    const doc = deserializeDocument(data.board, false);
    if (!isBoard(doc)) return null;

    // Restore off-canvas pixels alongside the board since `.baipix` files omit `layer.outside`.
    if (Array.isArray(data.outside)) {
      const savedOutside: unknown[] = data.outside;

      // Saved entries match layers by position
      doc.layers.forEach((layer, index) => {
        const outside = decodeOutside(savedOutside[index]);
        if (outside) layer.outside = outside;
      });
    }

    const id = typeof data.id === 'string' ? { id: data.id } : {};
    return { ...id, doc };
  } catch {
    return null;
  }
}

/** UTF-8 safe base64, in chunks (a big drawing makes a long string). */
function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);

  // Passing all bytes at once could overflow the call stack
  const chunkSize = 0x8000;
  let binary = '';

  for (let start = 0; start < bytes.length; start += chunkSize) {
    const chunk = bytes.subarray(start, start + chunkSize);
    binary += String.fromCharCode(...chunk);
  }

  return btoa(binary);
}

const fromBase64 = (b: string): string =>
  new TextDecoder().decode(Uint8Array.from(atob(b), (c) => c.charCodeAt(0)));

/** The clipboard's HTML for a copied board. */
export const boardClipHtml = (clip: BoardClip): string =>
  `<meta charset="utf-8"><span ${ATTRIBUTE}="${toBase64(encodeBoardClip(clip))}"></span>`;

/** A copied board from the clipboard's HTML, or null if it holds none. */
export function boardClipFromHtml(html: string): BoardClip | null {
  // The board is stored as base64 in an HTML attribute
  const attributePattern = new RegExp(`${ATTRIBUTE}="([A-Za-z0-9+/=]+)"`);

  const match = html.match(attributePattern);
  if (!match) return null;

  const encodedClip = match[1];

  try {
    const json = fromBase64(encodedClip);

    return decodeBoardClip(json);
  } catch {
    return null;
  }
}
