import { newId, type Layer, type PixelDoc } from './document';
import { bakeEffects } from './effects';
import type { Outside } from './outside';

/**
 * Animation frames. A board's layers are the same on every frame (name, visibility, effects, blend
 * mode…): only their pixels change from one frame to the next, like Aseprite's cels. The active
 * frame's pixels are the layers' own `pixels`, so drawing, exporting and everything else work on it
 * as on a board without frames; the other frames' pixels wait in each layer's `cels`.
 *
 * A board without `frames` is a single frame, as every board was before.
 */
export interface Frame {
  id: string;
  /** How long it shows when playing, in ms. */
  duration: number;
}

/** What a layer holds on a frame other than the active one. Never changed in place. */
export interface Cel {
  pixels: Uint32Array;
  outside?: Outside;
}

export const DEFAULT_DURATION = 100;
export const DURATION = { min: 10, max: 10_000 };
export const MAX_FRAMES = 999;

export const frameCount = (doc: PixelDoc): number => doc.frames?.length ?? 1;

export const activeFrame = (doc: PixelDoc): number => doc.activeFrame ?? 0;

export const createFrame = (duration = DEFAULT_DURATION): Frame => ({ id: newId('frame'), duration });

export const clampDuration = (ms: number): number =>
  Math.min(DURATION.max, Math.max(DURATION.min, Math.round(ms) || DEFAULT_DURATION));

/** A layer's pixels on frame `f`: its own on the active frame. */
export function celOf(doc: PixelDoc, layer: Layer, f: number): Cel {
  if (f === activeFrame(doc))
    return { pixels: layer.pixels, ...(layer.outside && { outside: layer.outside }) };
  return layer.cels?.[f] ?? { pixels: new Uint32Array(doc.width * doc.height) };
}

/**
 * Makes every layer hold one cel per frame: a layer that has none, or not as many (a new layer, one
 * moved or pasted from another board), shows its pixels on the frames it misses. Drops `frames`
 * when there is only one left.
 */
export function normalizeFrames(doc: PixelDoc): void {
  const n = frameCount(doc);
  if (n < 2) {
    delete doc.frames;
    delete doc.activeFrame;
    for (const layer of doc.layers) delete layer.cels;
    return;
  }
  const active = Math.min(n - 1, Math.max(0, activeFrame(doc)));
  doc.activeFrame = active;
  for (const layer of doc.layers) {
    const size = layer.pixels.length;
    // Cels of another size come from a board of another size: they're dropped.
    const cels = (layer.cels ?? []).map((c) => (c && c.pixels.length !== size ? undefined : c));
    if (cels.length === n && cels[active] === null && cels.every((c, f) => c || f === active)) continue;
    // Its pixels are its frame's where its cels have a gap (a layer from another board), or every
    // frame's when it has none.
    const own: Cel = { pixels: layer.pixels, ...(layer.outside && { outside: layer.outside }) };
    const gap = cels.includes(null) ? cels.indexOf(null) : cels[active] ? -1 : active;
    const at = (f: number): Cel =>
      f === gap
        ? own
        : (cels[f] ?? { pixels: own.pixels.slice(), ...(own.outside && { outside: own.outside }) });
    const shown = at(active);
    layer.cels = Array.from({ length: n }, (_, f) => (f === active ? null : at(f)));
    if (shown !== own) {
      layer.pixels = shown.pixels.slice();
      if (shown.outside) layer.outside = shown.outside;
      else delete layer.outside;
    }
  }
}

/**
 * A layer taken off the board when its frames were `ids` (frame `shown` showing), fitted to the
 * board's frames as they are now: each frame still there gets its own pixels back, wherever it
 * moved, a frame added since gets none, and a frame deleted since takes its pixels with it.
 */
export function refitCels(doc: PixelDoc, layer: Layer, ids: string[], shown: number): Layer {
  const own: Cel = { pixels: layer.pixels, ...(layer.outside && { outside: layer.outside }) };
  const cels = new Map(ids.map((id, f) => [id, f === shown ? own : layer.cels?.[f]]));
  const active = activeFrame(doc);
  const fitted = (doc.frames ?? []).map(
    (frame): Cel => cels.get(frame.id) ?? { pixels: new Uint32Array(doc.width * doc.height) },
  );
  const { pixels, outside } = fitted[active];
  const refitted: Layer = {
    ...layer,
    pixels: pixels.slice(),
    cels: fitted.map((c, f) => (f === active ? null : c)),
  };
  if (outside) refitted.outside = outside;
  else delete refitted.outside;
  return refitted;
}

/**
 * Shows frame `f`: each layer puts its pixels away in its cels and takes the frame's. The frame's
 * pixels are copied in, so what's drawn on them never changes a cel shared with the undo history.
 */
export function showFrame(doc: PixelDoc, f: number): void {
  const from = activeFrame(doc);
  if (!doc.frames || f === from || f < 0 || f >= doc.frames.length) return;
  for (const layer of doc.layers) {
    const cels = layer.cels!;
    const cel = cels[f] ?? { pixels: new Uint32Array(doc.width * doc.height) };
    cels[from] = { pixels: layer.pixels, ...(layer.outside && { outside: layer.outside }) };
    cels[f] = null;
    layer.pixels = cel.pixels.slice();
    if (cel.outside) layer.outside = cel.outside;
    else delete layer.outside;
  }
  doc.activeFrame = f;
}

/** Runs `fn` on every frame in turn, the board showing it, then comes back to the active frame. */
export function eachFrame(doc: PixelDoc, fn: (f: number) => void): void {
  const active = activeFrame(doc);
  for (let f = 0; f < frameCount(doc); f++) {
    showFrame(doc, f);
    fn(f);
  }
  showFrame(doc, active);
}

/** What `fn` gives on every frame, in order. */
export function onEachFrame<T>(doc: PixelDoc, fn: (f: number) => T): T[] {
  const out: T[] = [];
  eachFrame(doc, (f) => out.push(fn(f)));
  return out;
}

/** Gives a new layer its pixels on every frame: `pixels[f]` on frame `f`. */
export function setCels(doc: PixelDoc, layer: Layer, pixels: Uint32Array[]): void {
  const active = activeFrame(doc);
  layer.pixels = pixels[active];
  delete layer.outside;
  if (doc.frames) layer.cels = pixels.map((p, f) => (f === active ? null : { pixels: p }));
}

/** Writes a layer's effects into its pixels on every frame, and drops them. */
export function bakeEffectsOnEveryFrame(doc: PixelDoc, layer: Layer): void {
  const effects = layer.effects;
  if (!effects) return;
  const palette = doc.palette && doc.palette.key !== 'drawing' ? doc.palette.colors : undefined;
  eachFrame(doc, () => {
    layer.effects = effects;
    bakeEffects(layer, doc.width, doc.height, palette);
  });
}

/**
 * Adds a frame after `at`, a copy of it, and shows it. An `empty` one keeps only the scenery: the
 * layers that are the same on every frame (a sky, the ground); on a board of one frame, where every
 * layer is, only the active layer is left empty.
 */
export function addFrame(doc: PixelDoc, at = activeFrame(doc), empty = false): void {
  const n = frameCount(doc);
  if (n >= MAX_FRAMES) return;
  at = Math.min(n - 1, Math.max(0, at));
  normalizeFrames(doc);
  const duration = doc.frames?.[at].duration ?? DEFAULT_DURATION;
  const kept = (layer: Layer, i: number) => !empty || (n > 1 ? isStill(doc, layer) : i !== doc.activeLayer);
  const copies = doc.layers.map((layer, i): Cel => {
    if (!kept(layer, i)) return { pixels: new Uint32Array(doc.width * doc.height) };
    const { pixels, outside } = celOf(doc, layer, at);
    return { pixels: pixels.slice(), ...(outside && { outside }) };
  });
  if (!doc.frames) {
    doc.frames = [createFrame()];
    doc.activeFrame = 0;
    for (const layer of doc.layers) layer.cels = [null];
  }
  doc.layers.forEach((layer, i) => layer.cels!.splice(at + 1, 0, copies[i]));
  doc.frames.splice(at + 1, 0, createFrame(duration));
  if (activeFrame(doc) > at) doc.activeFrame = activeFrame(doc) + 1;
  showFrame(doc, at + 1);
}

/** Deletes frame `f`; the last one can't be. Shows the frame that takes its place. */
export function deleteFrame(doc: PixelDoc, f: number): boolean {
  if (!doc.frames || doc.frames.length < 2 || f < 0 || f >= doc.frames.length) return false;
  // Away from the frame first, so its pixels are a cel like the others.
  showFrame(doc, f === 0 ? 1 : f - 1);
  for (const layer of doc.layers) layer.cels!.splice(f, 1);
  doc.frames.splice(f, 1);
  if (activeFrame(doc) > f) doc.activeFrame = activeFrame(doc) - 1;
  const next = Math.min(f, doc.frames.length - 1);
  normalizeFrames(doc);
  showFrame(doc, next);
  return true;
}

/** Deletes the given frames, the last first; the board keeps at least one. */
export function deleteFrames(doc: PixelDoc, frames: number[]): boolean {
  let deleted = false;
  for (const f of [...new Set(frames)].sort((a, b) => b - a)) deleted = deleteFrame(doc, f) || deleted;
  return deleted;
}

/**
 * Reverses the order of the given frames, in the places they hold (the others don't move), keeping
 * the shown frame shown: a loop that goes back.
 */
export function reverseFrames(doc: PixelDoc, frames: number[]): boolean {
  const at = [...new Set(frames)].filter((f) => f >= 0 && f < frameCount(doc)).sort((a, b) => a - b);
  if (!doc.frames || at.length < 2) return false;
  const shown = doc.frames[activeFrame(doc)];
  const reorder = <T>(list: T[]) => {
    const picked = at.map((f) => list[f]).reverse();
    at.forEach((f, i) => (list[f] = picked[i]));
  };
  reorder(doc.frames);
  for (const layer of doc.layers) reorder(layer.cels!);
  doc.activeFrame = doc.frames.indexOf(shown);
  return true;
}

/** Moves frame `from` to index `to`, keeping the shown frame shown. */
export function moveFrame(doc: PixelDoc, from: number, to: number): boolean {
  const n = frameCount(doc);
  if (!doc.frames || from === to || from < 0 || from >= n || to < 0 || to >= n) return false;
  const shown = doc.frames[activeFrame(doc)];
  const move = <T>(list: T[]) => list.splice(to, 0, list.splice(from, 1)[0]);
  move(doc.frames);
  for (const layer of doc.layers) move(layer.cels!);
  doc.activeFrame = doc.frames.indexOf(shown);
  return true;
}

/** Sets frames' durations (all of them when `frames` is missing). A single frame has none. */
export function setDuration(doc: PixelDoc, ms: number, frames?: number[]): void {
  const d = clampDuration(ms);
  doc.frames?.forEach((frame, f) => {
    if (!frames || frames.includes(f)) frame.duration = d;
  });
}

/** Total duration in ms of the loop, or of the selected `frames` when given. */
export function totalDuration(doc: PixelDoc, frames?: number[]): number {
  if (!doc.frames) {
    if (!frames) return DEFAULT_DURATION;
    return new Set(frames).has(0) ? DEFAULT_DURATION : 0;
  }
  const picked = frames ? new Set(frames) : null;
  return doc.frames.reduce(
    (sum, frame, index) => (picked && !picked.has(index) ? sum : sum + frame.duration),
    0,
  );
}

/** Scales frames' durations proportionally by `factor` (clamped to `DURATION`), preserving rhythm. */
export function scaleDurations(doc: PixelDoc, factor: number, frames?: number[]): void {
  if (!Number.isFinite(factor) || factor <= 0) return;
  const picked = frames ? new Set(frames) : null;
  doc.frames?.forEach((frame, f) => {
    if (!picked || picked.has(f)) frame.duration = clampDuration(frame.duration * factor);
  });
}

/** Frames copied to paste elsewhere: each one's duration and its layers' pixels. */
export interface FrameCopy {
  duration: number;
  layers: { id: string; name: string; pixels: Uint32Array }[];
}

/** Copies the given frames, in order. */
export function copyFrames(doc: PixelDoc, frames: number[]): FrameCopy[] {
  return [...new Set(frames)]
    .filter((f) => f >= 0 && f < frameCount(doc))
    .sort((a, b) => a - b)
    .map((f) => ({
      duration: doc.frames?.[f].duration ?? DEFAULT_DURATION,
      layers: doc.layers.map((l) => ({ id: l.id, name: l.name, pixels: celOf(doc, l, f).pixels.slice() })),
    }));
}

/**
 * Pastes copied frames after frame `after`, and shows the last one. Each layer takes the pixels of
 * the same layer, found by id (the same board) or else by name (another board); a layer with no
 * match is left empty. Only on a board of the same size: false otherwise.
 */
export function pasteFrames(doc: PixelDoc, after: number, copies: FrameCopy[]): boolean {
  const size = doc.width * doc.height;
  if (!copies.length || copies.some((c) => c.layers.some((l) => l.pixels.length !== size))) return false;
  if (frameCount(doc) + copies.length > MAX_FRAMES) return false;
  copies.forEach((copy, i) => {
    addFrame(doc, after + i, true);
    for (const layer of doc.layers) {
      const match =
        copy.layers.find((l) => l.id === layer.id) ?? copy.layers.find((l) => l.name === layer.name);
      layer.pixels = match ? match.pixels.slice() : new Uint32Array(size);
      delete layer.outside;
    }
    doc.frames![activeFrame(doc)].duration = copy.duration;
  });
  return true;
}

export interface OnionSkin {
  /** Frames shown before and after the active one. */
  before: number;
  after: number;
  /** Opacity of the nearest ones, 0 to 1; the farther ones fade. */
  opacity: number;
  /** For a looping animation: past the ends, the frames from the other end. */
  loop?: boolean;
  /** Ghost only the layers being drawn (the picked ones), not every moving layer. */
  activeLayerOnly?: boolean;
  /** Ghosts tinted red before and blue after; their own colors when off. */
  tint?: boolean;
}

export const ONION = { max: 5 };

/**
 * The frames the onion skin shows around the active one, the nearest last so they lie on top, each
 * with its opacity: the nearest at `opacity`, each step farther fading by an equal share. Without
 * `loop`, the first frame has nothing before it; with it, the last ones come before it. A frame is
 * shown once at most, on the side it's nearest, and never the shown one itself.
 */
export function onionFrames(
  doc: PixelDoc,
  { before, after, opacity, loop }: OnionSkin,
): { frame: number; side: 'before' | 'after'; opacity: number }[] {
  const n = frameCount(doc);
  const at = activeFrame(doc);
  const out: { frame: number; side: 'before' | 'after'; opacity: number }[] = [];
  const taken = new Set([at]);
  // The nearest are taken first, so a frame both sides reach goes to the nearer one.
  for (let d = 1; d <= Math.max(before, after); d++)
    for (const [side, count, dir] of [
      ['before', before, -1],
      ['after', after, 1],
    ] as const) {
      if (d > count) continue;
      let frame = at + d * dir;
      if (loop) frame = ((frame % n) + n) % n;
      if (frame < 0 || frame >= n || taken.has(frame)) continue;
      taken.add(frame);
      out.push({ frame, side, opacity: (opacity * (count - d + 1)) / count });
    }
  // The farthest first, the nearest last: they lie on top.
  return out.sort((a, b) => a.opacity - b.opacity || (a.side === 'before' ? -1 : 1));
}

/**
 * The layers the onion skin ghosts. Without `ids`, every layer except the still scenery at the
 * bottom, which shows through from under the ghosts (see `stillUnder`). With `ids`, only those
 * layers — the ones being drawn — even when they are still scenery. A layer's own visibility
 * still decides whether it paints, as anywhere else.
 */
export function onionGhostLayers(doc: PixelDoc, ids?: string[]): Layer[] {
  if (ids) {
    const wanted = new Set(ids);
    return doc.layers.filter((l) => wanted.has(l.id));
  }
  const k = stillUnder(doc);
  return doc.layers.filter((_, i) => i >= k);
}

/** Whether a layer has the same pixels on every frame: scenery that doesn't move. */
export function isStill(doc: PixelDoc, layer: Layer): boolean {
  const shown = layer.pixels;
  for (let f = 0; f < frameCount(doc); f++) {
    const { pixels } = celOf(doc, layer, f);
    if (pixels === shown) continue;
    if (pixels.length !== shown.length) return false;
    for (let i = 0; i < shown.length; i++) if (pixels[i] !== shown[i]) return false;
  }
  return true;
}

/**
 * How many layers at the bottom of the stack, outside any group, are the same on every frame: a sky,
 * a room, the ground. The onion skin goes over them, as over the board's background color, or an
 * opaque one would hide it.
 */
export function stillUnder(doc: PixelDoc): number {
  let k = 0;
  while (k < doc.layers.length && !doc.layers[k].group && isStill(doc, doc.layers[k])) k++;
  return k;
}
