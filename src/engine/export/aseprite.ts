import type { Color } from '../color';
import type { BlendMode } from '../composite';
import type { Layer, LayerGroup, PixelDoc } from '../document';
import { celOf, DEFAULT_DURATION, frameCount } from '../frames';
import { layerTree, type LayerNode } from '../groups';
import { pixelBounds } from '../region';

/**
 * The drawing as an `.aseprite` file, to keep working on it in Aseprite: every
 * frame with its duration, the layers with their names, visibility, lock,
 * opacity and blend modes, the groups, and the palette. Written by hand from
 * Aseprite's file spec (https://github.com/aseprite/aseprite/blob/main/docs/ase-file-specs.md):
 * little-endian, a 128-byte header, then the frames, each made of chunks.
 */

const BLEND: Record<BlendMode, number> = {
  normal: 0,
  multiply: 1,
  screen: 2,
  overlay: 3,
  darken: 4,
  lighten: 5,
  'color-dodge': 6,
  'color-burn': 7,
  'hard-light': 8,
  'soft-light': 9,
  difference: 10,
  exclusion: 11,
};

const LAYER_CHUNK = 0x2004;
const CEL_CHUNK = 0x2005;
const PALETTE_CHUNK = 0x2019;

/** Layer flags. */
const VISIBLE = 1;
const EDITABLE = 2;
const BACKGROUND = 8;
const COLLAPSED = 32;

export interface AsepriteOptions {
  /** Palette colors to save with the file. */
  palette: Color[];
  /** Adds the document's background color as Aseprite's background layer. */
  background?: Color;
}

/** One item in Aseprite's layer list, including the optional synthetic background layer. */
type Entry =
  | {
      kind: 'background';
      /** Index in the file's layer list, which cels point. */
      index: number;
      level: number;
      /** The background color, as a layer of its own at the bottom. */
      background: Color;
    }
  | {
      kind: 'layer';
      index: number;
      level: number;
      layer: Layer;
    }
  | {
      kind: 'group';
      index: number;
      level: number;
      group: LayerGroup;
    };

/** Grows as it's written; everything little-endian, as Aseprite wants. */
class Writer {
  private bytes = new Uint8Array(1024);
  private view = new DataView(this.bytes.buffer);

  length = 0;

  private room(n: number) {
    if (this.length + n <= this.bytes.length) return;

    const bigger = new Uint8Array(Math.max(this.bytes.length * 2, this.length + n));
    bigger.set(this.bytes);

    this.bytes = bigger;
    this.view = new DataView(bigger.buffer);
  }

  byte(n: number) {
    this.room(1);
    this.view.setUint8(this.length, n);
    this.length += 1;
  }

  word(n: number) {
    this.room(2);
    this.view.setUint16(this.length, n, true);
    this.length += 2;
  }

  short(n: number) {
    this.room(2);
    this.view.setInt16(this.length, n, true);
    this.length += 2;
  }

  dword(n: number) {
    this.room(4);
    this.view.setUint32(this.length, n >>> 0, true);
    this.length += 4;
  }

  zeros(n: number) {
    for (let i = 0; i < n; i++) this.byte(0);
  }

  data(d: Uint8Array) {
    this.room(d.length);
    this.bytes.set(d, this.length);
    this.length += d.length;
  }

  string(s: string) {
    const utf8 = new TextEncoder().encode(s);
    this.word(utf8.length);
    this.data(utf8);
  }

  /** Writes a DWORD at an earlier offset (a size known only once what follows is written). */
  patch(at: number, n: number) {
    this.view.setUint32(at, n >>> 0, true);
  }

  done(): Uint8Array {
    return this.bytes.slice(0, this.length);
  }
}

/** Zlib-compressed bytes, as Aseprite stores cels (`deflate` in CompressionStream is zlib). */
async function zlib(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Builds the file's bottom-to-top layer list and assigns the indices used by cels. */
function buildLayerEntries(doc: PixelDoc, background: Color | undefined): Entry[] {
  // The layer list, bottom to top, a group right before its own layers (one level deeper).
  const entries: Entry[] = [];
  if (background !== undefined) entries.push({ kind: 'background', index: 0, level: 0, background });

  const walk = (nodes: LayerNode[], level: number) => {
    for (const node of nodes) {
      if (node.kind === 'layer')
        entries.push({ kind: 'layer', index: entries.length, level, layer: node.layer });
      else {
        entries.push({ kind: 'group', index: entries.length, level, group: node.group });
        walk(node.children, level + 1);
      }
    }
  };
  walk(layerTree(doc), 0);

  return entries;
}

/** Writes one size-prefixed Aseprite chunk and appends it to the frame. */
function addChunk(chunks: Writer[], type: number, write: (writer: Writer) => void): void {
  const writer = new Writer();
  writer.dword(0); // size, patched below
  writer.word(type);
  write(writer);
  writer.patch(0, writer.length);
  chunks.push(writer);
}

/** Serializes one layer or group entry into an Aseprite layer chunk. */
function addLayerChunk(chunks: Writer[], entry: Entry): void {
  addChunk(chunks, LAYER_CHUNK, (writer) => {
    let flags = 0;
    let type = 0;
    let blend = 0;
    let opacity = 1;
    let name = '';

    switch (entry.kind) {
      case 'background':
        flags = VISIBLE | EDITABLE | BACKGROUND;
        name = 'Background';
        break;

      case 'layer':
        // A guide layer travels as a hidden layer: it's there for reference, out of the render
        // (the editor keeps showing it, see #940).
        flags =
          (entry.layer.visible && !entry.layer.guide ? VISIBLE : 0) |
          (entry.layer.locked ? 0 : EDITABLE);
        blend = entry.layer.blendMode ? BLEND[entry.layer.blendMode] : 0;

        opacity = entry.layer.opacity;
        name = entry.layer.name;
        break;

      case 'group':
        flags = (entry.group.visible ? VISIBLE : 0) | (entry.group.locked ? 0 : EDITABLE);
        if (entry.group.collapsed) flags |= COLLAPSED;
        type = 1;
        blend = entry.group.blendMode ? BLEND[entry.group.blendMode] : 0;
        opacity = entry.group.opacity;
        name = entry.group.name;
        break;
    }

    writer.word(flags);
    writer.word(type); // 0: image, 1: group
    writer.word(entry.level);
    writer.word(0);
    writer.word(0);
    // A group without a blend mode passes through, which is what Aseprite's normal group does.
    writer.word(blend);
    writer.byte(Math.round(opacity * 255));
    writer.zeros(3);
    writer.string(name);
  });
}

/** Pixel data cropped to the smallest non-transparent rectangle in document coordinates. */
interface CroppedCel {
  x: number;
  y: number;
  width: number;
  height: number;
  pixels: Uint32Array;
}

/** An entry's pixels on frame `f`; groups have no pixel data. */
function entryPixels(doc: PixelDoc, entry: Entry, f: number): Uint32Array | undefined {
  if (entry.kind === 'background') return new Uint32Array(doc.width * doc.height).fill(entry.background);
  if (entry.kind === 'layer') return celOf(doc, entry.layer, f).pixels;
  return undefined;
}

/** Creates the smallest cel image for an entry's pixels. */
function cropCel(sourcePixels: Uint32Array, W: number, H: number): CroppedCel | undefined {
  const bounds = pixelBounds(sourcePixels, W, H);
  if (!bounds) return undefined;

  const pixels = new Uint32Array(bounds.w * bounds.h);

  for (let y = 0; y < bounds.h; y++)
    pixels.set(
      sourcePixels.subarray((bounds.y + y) * W + bounds.x, (bounds.y + y) * W + bounds.x + bounds.w),
      y * bounds.w,
    );

  return { x: bounds.x, y: bounds.y, width: bounds.w, height: bounds.h, pixels };
}

/** Adds one cel chunk; the caller awaits each entry to preserve chunk order. */
async function addCelChunk(
  chunks: Writer[],
  entry: Entry,
  pixels: Uint32Array,
  W: number,
  H: number,
): Promise<void> {
  const cel = cropCel(pixels, W, H);

  if (!cel) return;

  // 0xAABBGGRR in memory, little-endian: the bytes are R, G, B, A, Aseprite's RGBA order.
  const compressed = await zlib(new Uint8Array(cel.pixels.buffer));

  addChunk(chunks, CEL_CHUNK, (writer) => {
    writer.word(entry.index);
    writer.short(cel.x);
    writer.short(cel.y);
    writer.byte(255);
    writer.word(2); // compressed image
    writer.short(0); // z-index
    writer.zeros(5);
    writer.word(cel.width);
    writer.word(cel.height);
    writer.data(compressed);
  });
}

/** Adds a cel that shows the same pixels as the entry's cel on an earlier frame, as Aseprite links them. */
function addLinkedCelChunk(chunks: Writer[], entry: Entry, frame: number, x: number, y: number): void {
  addChunk(chunks, CEL_CHUNK, (writer) => {
    writer.word(entry.index);
    writer.short(x);
    writer.short(y);
    writer.byte(255);
    writer.word(1); // linked cel
    writer.short(0); // z-index
    writer.zeros(5);
    writer.word(frame);
  });
}

const samePixels = (a: Uint32Array, b: Uint32Array) => a === b || a.every((c, i) => c === b[i]);

/** Serializes the optional palette chunk, limited to the colors supplied by the caller. */
function addPaletteChunk(chunks: Writer[], palette: Color[]): void {
  if (!palette.length) return;

  addChunk(chunks, PALETTE_CHUNK, (writer) => {
    writer.dword(palette.length);
    writer.dword(0);
    writer.dword(palette.length - 1);
    writer.zeros(8);

    for (const c of palette) {
      writer.word(0);
      writer.byte(c & 0xff);
      writer.byte((c >>> 8) & 0xff);
      writer.byte((c >>> 16) & 0xff);
      writer.byte((c >>> 24) & 0xff);
    }
  });
}

/** Builds an Aseprite file with every frame of the document, from its export options. */
export async function toAseprite(doc: PixelDoc, options: AsepriteOptions): Promise<Uint8Array> {
  const { width: W, height: H } = doc;
  const entries = buildLayerEntries(doc, options.background);
  const palette = options.palette.slice(0, 256);
  const frames = new Writer();
  const count = frameCount(doc);
  // Where each entry's pixels were last written in full: the same pixels on a later frame link to it.
  const written = new Map<Entry, { frame: number; pixels: Uint32Array }>();

  for (let f = 0; f < count; f++) {
    const chunks: Writer[] = [];

    // The palette and the layers, once, on the first frame.
    if (f === 0) {
      addPaletteChunk(chunks, palette);
      for (const entry of entries) addLayerChunk(chunks, entry);
    }

    // A cel per drawn layer, cropped to what's drawn, or linked when it's as on an earlier frame.
    for (const entry of entries) {
      const pixels = entryPixels(doc, entry, f);
      if (!pixels) continue;
      const last = written.get(entry);
      if (last && samePixels(last.pixels, pixels)) {
        const bounds = pixelBounds(pixels, W, H);
        if (bounds) addLinkedCelChunk(chunks, entry, last.frame, bounds.x, bounds.y);
        continue;
      }
      written.set(entry, { frame: f, pixels });
      await addCelChunk(chunks, entry, pixels, W, H);
    }

    // The frame: its header, then the chunks.
    frames.dword(16 + chunks.reduce((n, c) => n + c.length, 0));
    frames.word(0xf1fa);
    frames.word(Math.min(chunks.length, 0xffff));
    frames.word(doc.frames?.[f].duration ?? DEFAULT_DURATION); // ms
    frames.zeros(2);
    frames.dword(chunks.length);
    for (const c of chunks) frames.data(c.done());
  }

  // The header.
  const file = new Writer();

  file.dword(128 + frames.length);
  file.word(0xa5e0);
  file.word(count); // frames
  file.word(W);
  file.word(H);
  file.word(32); // RGBA
  file.dword(1 | 2); // layer opacity and group opacity/blend are meaningful
  file.word(100); // speed (deprecated)
  file.dword(0);
  file.dword(0);
  file.byte(0); // transparent index (indexed sprites only)
  file.zeros(3);
  file.word(palette.length === 256 ? 0 : palette.length);
  file.byte(1); // pixel width
  file.byte(1); // pixel height
  file.short(0); // grid x
  file.short(0); // grid y
  file.word(16); // grid width
  file.word(16); // grid height
  file.zeros(84);
  file.data(frames.done());

  return file.done();
}
