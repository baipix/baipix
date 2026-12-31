import { isBoard, type PixelDoc } from '../engine/document';
import { deserializeDocument, serializeDocument } from './fileFormat';

/**
 * A copied board on the system clipboard, so it pastes in the same file, another file, or another
 * tab: JSON like a `.baipix` file, base64 in an attribute of the clipboard's HTML, as copied layers
 * do. Other apps get the PNG and SVG that go along with it.
 */
const KIND = 'baipix-board';
const ATTRIBUTE = 'data-baipix-board';

export interface BoardClip {
  /** Which copy this is: tells an older copy left on the system clipboard from a newer one here. */
  id?: string;
  doc: PixelDoc;
}

export function encodeBoardClip(clip: BoardClip): string {
  return JSON.stringify({
    kind: KIND,
    version: 1,
    ...(clip.id && { id: clip.id }),
    board: serializeDocument(clip.doc),
  });
}

/** A copied board back from `encodeBoardClip`'s JSON, checked like a file. Null when it isn't one. */
export function decodeBoardClip(json: string): BoardClip | null {
  try {
    const data = JSON.parse(json) as Record<string, unknown>;
    if (data.kind !== KIND || !data.board || typeof data.board !== 'object') return null;

    // `inFile = false` detaches instances whose master is not on this board, keeping their pixels.
    const doc = deserializeDocument(data.board, false);
    if (!isBoard(doc)) return null;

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
