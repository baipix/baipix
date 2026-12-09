import { bayerOn, ditherSecond } from '../dither';
import { pressureRangeValue } from '../pressure';
import { shiftLightness } from '../palette';
import { alpha, type Color } from '../color';
import type { Point } from '../math';
import { brush, isDoubledCorner } from '../raster';
import {
  followPointer,
  mirrorsOf,
  pixelIndex,
  pressureAdjustedValue,
  pressureDitherLevel,
  setPixel,
  stamp,
  straightLine,
  strokeColors,
} from './paint';
import type { Stroke, Tool } from './types';

/**
 * Paints one randomly selected variant of a Nature Stamp with random flips,
 * shifted by up to `jitter` pixels so a filled area does not look like a grid.
 * Stamp colors are preserved; canvas symmetry is applied to every pixel.
 */
function stampNatureVariant(s: Stroke, p: Point): void {
  const preset = s.natureStamp;
  if (!preset?.variants.length) return;

  const index = Math.floor(Math.random() * preset.variants.length);
  const variant = preset.variants[index];

  const randomFlipX = Math.random() < 0.5;
  const flipX = preset.allowHorizontalFlip && randomFlipX;
  const randomFlipY = Math.random() < 0.5;
  const flipY = preset.allowVerticalFlip && randomFlipY;

  const randomShift = () => Math.floor(Math.random() * (2 * preset.jitter + 1)) - preset.jitter;
  const shiftX = randomShift();
  const shiftY = randomShift();

  const ox = Math.floor((variant.width - 1) / 2) - shiftX;
  const oy = Math.floor((variant.height - 1) / 2) - shiftY;

  for (let by = 0; by < variant.height; by++) {
    for (let bx = 0; bx < variant.width; bx++) {
      const sx = flipX ? variant.width - 1 - bx : bx;
      const sy = flipY ? variant.height - 1 - by : by;

      const color = variant.pixels[sy * variant.width + sx];
      if (!(color >>> 24)) continue;

      const x = p.x - ox + bx;
      const y = p.y - oy + by;

      for (const m of mirrorsOf(s, x, y)) {
        setPixel(s, m.x, m.y, color);
      }
    }
  }
}

/**
 * Places Nature Stamps at regular intervals along the Pencil stroke.
 * Distance is accumulated between rasterized pointer positions.
 */
function paintNatureStamp(s: Stroke, p: Point): void {
  const preset = s.natureStamp;
  if (!preset?.variants.length) return;

  let spacing = s.scratch.natureStampSpacing as number | undefined;

  if (spacing === undefined) {
    const baseSpacing = Math.max(...preset.variants.map((v) => Math.max(v.width, v.height)));
    const density = Math.max(25, Math.min(200, s.options.natureStampDensity));
    spacing = Math.max(1, (baseSpacing * 100) / density);

    s.scratch.natureStampSpacing = spacing;
  }

  const previous = s.scratch.natureStampLastPoint as Point | undefined;

  // The first stamp is placed at the beginning of the stroke.
  if (!previous) {
    stampNatureVariant(s, p);
    s.scratch.natureStampLastPoint = p;
    s.scratch.natureStampDistance = 0;

    return;
  }

  const dx = p.x - previous.x;
  const dy = p.y - previous.y;
  const segmentLength = Math.hypot(dx, dy);

  if (!segmentLength) return;

  let travelled = 0;
  let distanceSinceLastStamp = (s.scratch.natureStampDistance as number | undefined) ?? 0;

  while (travelled + spacing - distanceSinceLastStamp <= segmentLength) {
    travelled += spacing - distanceSinceLastStamp;

    const ratio = travelled / segmentLength;

    stampNatureVariant(s, {
      x: Math.round(previous.x + dx * ratio),
      y: Math.round(previous.y + dy * ratio),
    });

    distanceSinceLastStamp = 0;
  }

  s.scratch.natureStampDistance = distanceSinceLastStamp + segmentLength - travelled;
  s.scratch.natureStampLastPoint = p;
}

/** Paints at `p`; with `fill` (or the lassoFill option), also records the path to fill at the end. */
function paint(s: Stroke, p: Point, fill = s.options.lassoFill): void {
  if (s.natureStamp) {
    paintNatureStamp(s, p);
    return;
  }

  const [c1, c2] = strokeColors(s);
  if (s.options.outlinePaint && !s.customBrush) {
    outlineAt(s, p, c1);
    if (fill) ((s.scratch.path as Point[] | undefined) ?? (s.scratch.path = [])).push(p);
    return;
  }
  if (s.options.pixelPerfect && s.options.size === 1 && !s.customBrush) {
    const n = s.trail.length;
    if (n && s.trail[n - 1].x === p.x && s.trail[n - 1].y === p.y) return;
    // How many times the stroke went through each pixel: a corner it drew earlier too (a scribble
    // crossing itself) stays, instead of leaving a hole in what it drew.
    const passes = (s.scratch.passes ??= new Uint16Array(s.doc.width * s.doc.height)) as Uint16Array;
    const at = (q: Point) =>
      q.x >= 0 && q.y >= 0 && q.x < s.doc.width && q.y < s.doc.height ? q.y * s.doc.width + q.x : -1;
    if (n >= 2 && isDoubledCorner(s.trail[n - 2], s.trail[n - 1], p)) {
      const corner = s.trail.pop()!;
      const k = at(corner);
      if (k < 0 || --passes[k] === 0)
        for (const m of mirrorsOf(s, corner.x, corner.y)) {
          const i = pixelIndex(s, m.x, m.y);
          if (i >= 0) s.layer.pixels[i] = s.base[i];
        }
    }
    const k = at(p);
    if (k >= 0) passes[k]++;
    s.trail.push(p);
  }
  const level = s.options.dither && !s.customBrush ? pressureDitherLevel(s) : null;
  if (s.options.mix && !s.customBrush) mixAt(s, p, c1);
  else if (s.customBrush) stampBrush(s, p, c1, c2);
  else if (level !== null) stampDensity(s, p, c1, level);
  else stamp(s, p.x, p.y, c1, c2, s.options.dither);
  if (fill) ((s.scratch.path as Point[] | undefined) ?? (s.scratch.path = [])).push(p);
}

/** The outline's color: the next darker one of the color's ramp in the palette, or a darker shade. */
function outlineColor(s: Stroke, color: Color): Color {
  return (
    (s.scratch.outlineColor as Color | undefined) ??
    (s.scratch.outlineColor =
      s.palette.shade(color, -1, 'ramp') ??
      s.palette.shade(color, -1, 'palette') ??
      shiftLightness(color, -1, 2, true))
  );
}

/**
 * Outline as you paint: the brush lays its color, and the pixels touching the stroke on a side,
 * that the stroke hasn't covered, take a darker shade, like the Outline effect on the stroke as it
 * grows. Where the stroke goes over its own outline, the color covers it.
 */
function outlineAt(s: Stroke, p: Point, color: Color): void {
  const { width, height } = s.doc;
  const painted = (s.scratch.painted ??= new Uint8Array(width * height)) as Uint8Array;
  const edge = outlineColor(s, color);
  const laid: number[] = [];
  brush(
    p.x,
    p.y,
    pressureAdjustedValue(s, s.options.size),
    (x, y) => {
      for (const m of mirrorsOf(s, x, y)) {
        const i = pixelIndex(s, m.x, m.y);
        if (i < 0 || painted[i]) continue;
        painted[i] = 1;
        s.layer.pixels[i] = color;
        laid.push(i);
      }
    },
    s.options.roundTip,
  );
  for (const i of laid) {
    const x = i % width;
    const y = (i - x) / width;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const j = ny * width + nx;
      if (!painted[j]) s.layer.pixels[j] = edge;
    }
  }
}

/**
 * Mix: like watercolor, the color goes into each pixel under the brush by the strength, once per
 * stroke (painting over again goes further), and the result is a color of the palette, the one
 * closest to the mix and on the way. On an empty pixel, the color is laid as it is.
 */
function mixAt(s: Stroke, p: Point, color: Color): void {
  // With pen pressure, like dithering: the brush keeps its size and pressing harder mixes more,
  // from a tenth of the way up to the strength set.
  const { mixStrength, pressureEnabled, pressureCurve } = s.options;
  const strength =
    pressureEnabled && s.pressureActive
      ? pressureRangeValue(10, mixStrength, s.pressure ?? 0.5, pressureCurve / 100)
      : mixStrength;
  brush(
    p.x,
    p.y,
    s.options.size,
    (x, y) => {
      for (const m of mirrorsOf(s, x, y)) {
        const i = pixelIndex(s, m.x, m.y);
        if (i < 0 || s.visited[i]) continue;
        s.visited[i] = 1;
        const under = s.base[i];
        s.layer.pixels[i] = alpha(under) ? s.palette.mix(under, color, strength / 100) : color;
      }
    },
    s.options.roundTip,
  );
}

/**
 * Dithering with pen pressure, like shading with a pencil on paper: the brush, at its full size,
 * lays its color on `level` of each 4×4 block's 16 pixels and leaves the others as they are. A
 * light touch makes a sparse grid, pressing harder fills it in, through the Bayer levels; what's
 * laid stays, so going over again only adds.
 */
function stampDensity(s: Stroke, p: Point, color: Color, level: number): void {
  brush(
    p.x,
    p.y,
    s.options.size,
    (x, y) => {
      if (bayerOn(level, x, y)) for (const m of mirrorsOf(s, x, y)) setPixel(s, m.x, m.y, color);
    },
    s.options.roundTip,
  );
}

/**
 * A custom brush, centered on `p`: its own colors, or its shape in the stroke's colors (stencil),
 * mirrored pixel by pixel like any stroke.
 */
function stampBrush(s: Stroke, p: Point, c1: Color, c2: Color): void {
  const b = s.customBrush!;
  const ox = Math.floor((b.width - 1) / 2);
  const oy = Math.floor((b.height - 1) / 2);
  for (let by = 0; by < b.height; by++)
    for (let bx = 0; bx < b.width; bx++) {
      const c = b.pixels[by * b.width + bx];
      if (!(c >>> 24)) continue;
      const x = p.x - ox + bx;
      const y = p.y - oy + by;
      const color = s.options.brushOwnColors
        ? c
        : s.options.dither && ditherSecond(s.options.ditherPattern, x, y)
          ? c2
          : c1;
      for (const m of mirrorsOf(s, x, y)) setPixel(s, m.x, m.y, color);
    }
}

/**
 * Lasso fill: closes the stroke back to its start and fills the pixels whose centers lie inside
 * (even-odd rule), with the stroke's colors and dithering, mirrored like the stroke.
 */
function fillPath(s: Stroke): void {
  const path = s.scratch.path as Point[] | undefined;
  if (!path || path.length < 3) return;
  const [c1, c2] = strokeColors(s);
  const paintAt = (x: number, y: number) => {
    const color = s.options.dither && ditherSecond(s.options.ditherPattern, x, y) ? c2 : c1;
    for (const m of mirrorsOf(s, x, y)) setPixel(s, m.x, m.y, color);
  };
  // The outline itself, corners included (pixel-perfect removes some while drawing): a solid shape.
  for (const q of path) paintAt(q.x, q.y);
  const ys = path.map((q) => q.y);
  const top = Math.max(0, Math.min(...ys));
  const bottom = Math.min(s.doc.height - 1, Math.max(...ys));
  for (let y = top; y <= bottom; y++) {
    const cy = y + 0.5;
    const xs: number[] = [];
    for (let i = 0; i < path.length; i++) {
      const a = path[i];
      const b = path[(i + 1) % path.length];
      const ay = a.y + 0.5;
      const by = b.y + 0.5;
      if (ay <= cy !== by <= cy) xs.push(a.x + 0.5 + ((cy - ay) * (b.x - a.x)) / (by - ay));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const from = Math.max(0, Math.ceil(xs[k] - 0.5));
      const to = Math.min(s.doc.width - 1, Math.floor(xs[k + 1] - 0.5));
      for (let x = from; x <= to; x++) paintAt(x, y);
    }
  }
}

export const pencil: Tool = {
  id: 'pencil',
  editsPixels: true,
  paintsColor: true,
  onDown: (s, p, mods) => {
    if (!straightLine(s, p, !!mods.snap, (q) => paint(s, q))) paint(s, p);
  },
  onMove: (s, p) => followPointer(s, p, (q) => paint(s, q)),
  onUp: (s) => fillPath(s),
};

/** The Lasso fill tool: draws like the Pencil, and always fills the shape when the stroke ends. */
export const lassoFillTool: Tool = {
  id: 'lassoFill',
  editsPixels: true,
  paintsColor: true,
  onDown: (s, p) => paint(s, p, true),
  onMove: (s, p) => followPointer(s, p, (q) => paint(s, q, true)),
  onUp: (s) => fillPath(s),
};
