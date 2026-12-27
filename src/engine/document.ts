import { alpha, type Color } from './color';
import type { BoardLight } from './light';
import type { LayerEffect } from './effects';
import { syncInstances, type ComponentFrame, type InstanceRef } from './components';
import type { BlendMode } from './composite';
import { reframe, reframeCels, type Outside } from './outside';
import type { Cel, Frame } from './frames';

export const MAX_SIZE = 512;

export interface Layer {
  id: string;
  name: string;
  visible: boolean;
  /** Locked layers can't be painted on (they can still be moved, renamed or deleted). */
  locked: boolean;
  /**
   * A guide layer helps while drawing (a ground line, a height grid) but stays out of every
   * export: flatten skips it when asked (see #940).
   */
  guide?: true;
  /** 0..1 */
  opacity: number;
  /** How it mixes with the layers under it; missing: normal. */
  blendMode?: BlendMode;
  /** width × height packed colors, row-major. */
  pixels: Uint32Array;
  /** What was moved off the canvas, kept to bring it back (see outside.ts). */
  outside?: Outside;
  /** The group it's in (its innermost one); missing: at the top level. */
  group?: string;
  /** This layer is a component's master: the sprite is its pixels inside this frame. */
  component?: ComponentFrame;
  /** This layer is an instance of a master: its pixels are rendered from it (see components.ts). */
  instance?: InstanceRef;
  /** Effects drawn from its pixels when the picture is put together (see effects.ts). */
  effects?: LayerEffect[];
  /**
   * Its pixels on each animation frame, when the board has frames; null on the active frame, whose
   * pixels are `pixels` (see frames.ts).
   */
  cels?: (Cel | null)[];
}

/**
 * A group of layers. Its layers sit next to each other in `doc.layers`, each pointing at its
 * innermost group; groups nest up to four levels deep (see groups.ts).
 */
export interface LayerGroup {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  /** 0..1, applied over its layers' own. */
  opacity: number;
  /** Missing: pass-through, each layer blends on its own. */
  blendMode?: BlendMode;
  /** Folded in the Layers panel. */
  collapsed?: boolean;
  /** The group it's in, for a group inside another one. */
  parent?: string;
}

/** How pixels are rendered on export (and optionally previewed on the canvas). */
export interface RenderSettings {
  /** Size of one pixel in the exported file, in px. */
  pixelSize: number;
  /** Gap between pixels in the exported file, in px. */
  gap: number;
}

/**
 * An image under the drawing to trace over. Never exported, not part of the undo history, and not
 * in .baipix files: it's only kept with the workspace. Position and size are in art pixels.
 */
export interface ReferenceImage {
  /** Data URL (WebP or PNG), scaled down on import. */
  src: string;
  /** Natural size of `src`, for its proportions. */
  width: number;
  height: number;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Clockwise rotation around the center, in degrees (-180 to 180). */
  rotation?: number;
  /** 0 to 1. */
  opacity: number;
  visible: boolean;
  /** Locked: the Move tool leaves it alone. */
  locked?: boolean;
}

export interface Guides {
  x: number[];
  y: number[];
}

/**
 * A file's palette: a preset (its key) or the file's own colors ('custom'), or 'drawing', the
 * colors the drawing uses, kept up to date as it changes (`colors` is then unused).
 */
export interface DocPalette {
  key: string;
  colors: Color[];
  /** The file's own colors, kept while trying presets, to come back to them. */
  custom?: Color[];
}

export interface PixelDoc {
  id: string;
  name: string;
  width: number;
  height: number;
  /** Bottom to top. */
  layers: Layer[];
  /** Groups of layers (missing: none). */
  groups?: LayerGroup[];
  activeLayer: number;
  /** 0 means no background. */
  background: Color;
  backgroundVisible: boolean;
  render: RenderSettings;
  /**
   * Symmetry axes, in pixels from the left and top edges, by half pixels: a whole number puts the axis
   * between two pixels, a .5 through the middle of one. Missing means the center of the canvas.
   */
  axisX?: number;
  axisY?: number;
  /**
   * Guides dragged out of the rulers, on pixel edges (x: vertical lines, y: horizontal ones).
   * Like the reference, they're not part of the undo history.
   */
  guides?: Guides;
  /**
   * The isometric grid, while it's on: how wide its 2:1 diamonds are, in pixels (see
   * `isoCellSize`). Like the guides, it's not part of the undo history.
   */
  isoGrid?: number;
  /** The isometric grid also has upright lines through its diamonds' corners, to build heights. */
  isoGridVertical?: boolean;
  /** The light to shade by, shown as a guide (see light.ts). Like the guides, not in the undo history. */
  light?: BoardLight;
  /**
   * When the file has several boards: the file it belongs to, and where it sits in the file, in
   * pixels. Missing: the document is a file of its own, its only board at (0, 0).
   */
  board?: BoardPlace;
  /** Used to name new layers ("Layer 3"). */
  layerCounter: number;
  /** The file's palette. Missing: the colors of the drawing (see `DocPalette`). */
  palette?: DocPalette;
  /** Last change, in ms since the epoch (for the home screen). Missing in older files. */
  updatedAt?: number;
  reference?: ReferenceImage;
  /** Animation frames (see frames.ts); missing: a single frame. */
  frames?: Frame[];
  /** The frame shown and drawn on, an index in `frames`. */
  activeFrame?: number;
}

let seq = 0;
export const newId = (prefix: string): string =>
  `${prefix}_${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function createLayer(name: string, width: number, height: number): Layer {
  return {
    id: newId('layer'),
    name,
    visible: true,
    locked: false,
    opacity: 1,
    pixels: new Uint32Array(width * height),
  };
}

export function createDocument(name: string, width: number, height: number, layerName = 'Layer 1'): PixelDoc {
  return {
    id: newId('doc'),
    name,
    width,
    height,
    layers: [createLayer(layerName, width, height)],
    activeLayer: 0,
    background: 0,
    backgroundVisible: true,
    render: { pixelSize: 8, gap: 0 },
    layerCounter: 1,
    updatedAt: Date.now(),
  };
}

export const cloneLayer = (layer: Layer, keepId = true): Layer => ({
  ...layer,
  id: keepId ? layer.id : newId('layer'),
  pixels: layer.pixels.slice(),
  ...(layer.component && { component: { ...layer.component } }),
  ...(layer.instance && { instance: { ...layer.instance } }),
  ...(layer.effects && { effects: layer.effects.map((e) => ({ ...e })) }),
  // Cels are never changed in place: the copy shares them.
  ...(layer.cels && { cels: layer.cels.slice() }),
});

/**
 * An isometric grid cell width: a multiple of 4 from 4 to 256, so its diamonds' corners (every
 * half cell across, every quarter cell down) fall on pixel corners.
 */
export const isoCellSize = (n: number): number => Math.min(256, Math.max(4, Math.round(n / 4) * 4));

/**
 * Where the isometric grid starts across: the top middle of the canvas, so on an isometric tile
 * (a 2:1 canvas) its diamonds line up with the tile's.
 */
export const isoGridOrigin = (width: number): number => Math.floor(width / 2);

/**
 * A board's place in a file of several boards, like a frame in Figma: each board is a document of
 * its own (size, layers, history), laid out side by side with the file's other boards.
 */
export interface BoardPlace {
  /** The file's id, shared by its boards (the first board's id when it was a file of its own). */
  file: string;
  /** The file's name; each board keeps its own name in `name`. */
  fileName: string;
  /** Its top left corner in the file, in pixels. */
  x: number;
  y: number;
  /** Keeps the board and everything in it unchanged until unlocked. */
  locked?: boolean;
  /**
   * A file with no board left: this blank board holds its place (its name, its palette), isn't
   * shown, and goes when a board is made.
   */
  empty?: boolean;
  /**
   * The file's layers outside every board, like objects on Figma's canvas: not a board of its own
   * (no background, frame or name shown, no export), it fits what it holds and goes when empty.
   */
  free?: boolean;
}

/** The file a document belongs to: its board's file, or itself. */
export const fileIdOf = (doc: PixelDoc): string => doc.board?.file ?? doc.id;

/** Whether a document is the blank board of a file with no board (see `BoardPlace.empty`). */
export const isEmptyBoard = (doc: PixelDoc): boolean => !!doc.board?.empty;

/** Whether a document holds a file's layers outside its boards (see `BoardPlace.free`). */
export const isFreeZone = (doc: PixelDoc): boolean => !!doc.board?.free;

/** Whether a document is one of a file's boards: neither its blank board nor its free layers. */
export const isBoard = (doc: PixelDoc): boolean => !isEmptyBoard(doc) && !isFreeZone(doc);

/** The name of the file a document belongs to. */
export const fileNameOf = (doc: PixelDoc): string => doc.board?.fileName ?? doc.name;

/**
 * A copy of a document. With `keepIds` false, its layers get new ids, recorded in `ids` (old to
 * new) when given: copying all the boards of a file, `relinkInstances` then points instances at
 * the copies of masters on other boards.
 */
export function cloneDocument(doc: PixelDoc, keepIds = true, ids?: Map<string, string>): PixelDoc {
  return {
    ...doc,
    id: keepIds ? doc.id : newId('doc'),
    render: { ...doc.render },
    ...(doc.guides && { guides: { x: [...doc.guides.x], y: [...doc.guides.y] } }),
    ...(doc.groups && { groups: doc.groups.map((g) => ({ ...g })) }),
    ...(doc.board && { board: { ...doc.board } }),
    ...(doc.light && { light: { ...doc.light } }),
    ...(doc.frames && { frames: doc.frames.map((f) => ({ ...f })) }),
    layers: keepIds ? doc.layers.map((l) => cloneLayer(l)) : cloneLayersWithNewIds(doc.layers, ids),
  };
}

/** Copies layers under new ids, instances still pointing at their (copied) masters. */
function cloneLayersWithNewIds(layers: Layer[], ids = new Map<string, string>()): Layer[] {
  const copies = layers.map((l) => cloneLayer(l, false));
  layers.forEach((l, i) => ids.set(l.id, copies[i].id));
  for (const copy of copies)
    if (copy.instance)
      copy.instance = { ...copy.instance, of: ids.get(copy.instance.of) ?? copy.instance.of };
  return copies;
}

/** Points the instances of `docs` at the copies of their masters, from `ids` (old to new). */
export function relinkInstances(docs: PixelDoc[], ids: Map<string, string>): void {
  for (const doc of docs)
    for (const layer of doc.layers)
      if (layer.instance && ids.has(layer.instance.of))
        layer.instance = { ...layer.instance, of: ids.get(layer.instance.of)! };
}

export const activeLayer = (doc: PixelDoc): Layer => doc.layers[doc.activeLayer];

export const hasBackground = (doc: PixelDoc): boolean => doc.backgroundVisible && alpha(doc.background) > 0;

/** Where the symmetry axes are: the center of the canvas unless they were moved. */
export const mirrorAxes = (doc: PixelDoc): { x: number; y: number } => ({
  x: doc.axisX ?? doc.width / 2,
  y: doc.axisY ?? doc.height / 2,
});

/** Where the old canvas's top-left lands when resizing without an offset: the drawing stays centered. */
export const centeredOffset = (doc: PixelDoc, width: number, height: number): { x: number; y: number } => ({
  x: Math.floor((width - doc.width) / 2),
  y: Math.floor((height - doc.height) / 2),
});

/**
 * Changes the canvas size, the old canvas's top-left landing at `offsetX`, `offsetY` in the new one
 * (centered by default). Moved symmetry axes, guides and the reference follow the drawing.
 */
export function resizeDocument(
  doc: PixelDoc,
  width: number,
  height: number,
  offsetX = centeredOffset(doc, width, height).x,
  offsetY = centeredOffset(doc, width, height).y,
): void {
  if (doc.axisX !== undefined) doc.axisX = Math.min(width, Math.max(0, doc.axisX + offsetX));
  if (doc.axisY !== undefined) doc.axisY = Math.min(height, Math.max(0, doc.axisY + offsetY));
  // Guides stay on the same pixels too.
  if (doc.guides)
    doc.guides = { x: doc.guides.x.map((g) => g + offsetX), y: doc.guides.y.map((g) => g + offsetY) };
  // The reference stays under the same pixels.
  if (doc.reference)
    doc.reference = { ...doc.reference, x: doc.reference.x + offsetX, y: doc.reference.y + offsetY };
  // A smaller canvas keeps what it cuts off, a bigger one brings back what was outside.
  for (const layer of doc.layers) {
    const r = reframe(layer.pixels, doc.width, doc.height, layer.outside, offsetX, offsetY, width, height);
    layer.pixels = r.pixels;
    layer.outside = r.outside;
    // The other frames are cropped or grown the same way.
    if (layer.cels)
      layer.cels = reframeCels(layer.cels, doc.width, doc.height, offsetX, offsetY, width, height);
    // Masters' frames and instances' places stay on the same pixels.
    if (layer.component) {
      const f = layer.component;
      const x = Math.max(0, f.x + offsetX);
      const y = Math.max(0, f.y + offsetY);
      const w = Math.min(width, f.x + offsetX + f.w) - x;
      const h = Math.min(height, f.y + offsetY + f.h) - y;
      layer.component = {
        x: Math.min(x, width - 1),
        y: Math.min(y, height - 1),
        w: Math.max(1, w),
        h: Math.max(1, h),
      };
    }
    if (layer.instance)
      layer.instance = { ...layer.instance, x: layer.instance.x + offsetX, y: layer.instance.y + offsetY };
  }
  doc.width = width;
  doc.height = height;
  syncInstances(doc);
}
