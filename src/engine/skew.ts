import type { PixelBlock } from './region';

/**
 * Which way a skew slides the pixels: 'y' moves each column up or down (a front face turned into a
 * side face, the isometric case), 'x' moves each row left or right (a wall that leans).
 */
export type SkewAxis = 'x' | 'y';

/** The clean slopes Shift snaps to, in pixels of shift per column (or row): 2:1, 1:1 and 1:2. */
export const SKEW_SLOPES = [0.5, 1, 2];

/**
 * How far the column (or row) at `distance` from the edge that stays slides: whole pixels, so a
 * slope of ½ moves the columns in pairs (0, 0, 1, 1, 2, 2…), a clean 2:1 line.
 */
export function skewShift(slope: number, distance: number): number {
  const steps = Math.floor(Math.abs(slope) * distance + 1e-9);
  return slope < 0 ? -steps || 0 : steps;
}

/**
 * Skews a block in pixel steps, without resampling: each column (axis 'y') or row (axis 'x')
 * slides by `skewShift(slope, distance(i))`. Returns the new block, grown to hold the slant, and
 * how far its top (or left) edge moved, which is negative when columns went up.
 */
export function skewBlock(
  block: PixelBlock,
  axis: SkewAxis,
  slope: number,
  distance: (i: number) => number,
): { block: PixelBlock; offset: number } {
  const { width, height, pixels } = block;
  const lines = axis === 'y' ? width : height;
  const shifts = Array.from({ length: lines }, (_, i) => skewShift(slope, distance(i)));
  const min = Math.min(0, ...shifts);
  const max = Math.max(0, ...shifts);
  const grow = max - min;
  const w = axis === 'x' ? width + grow : width;
  const h = axis === 'y' ? height + grow : height;
  const out = new Uint32Array(w * h);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const c = pixels[y * width + x];
      if (!c) continue;
      const tx = axis === 'x' ? x + shifts[y] - min : x;
      const ty = axis === 'y' ? y + shifts[x] - min : y;
      out[ty * w + tx] = c;
    }
  }
  return { block: { width: w, height: h, pixels: out }, offset: min };
}

/** The slope as a pixel artist says it: columns slid by ½ are a 2:1 slant, rows slid by 2 too. */
export function slopeName(axis: SkewAxis, slope: number): string {
  const k = Math.abs(slope);
  if (!k) return '0';
  const across = axis === 'y' ? 1 / k : k;
  const fmt = (v: number) => `${+v.toFixed(2)}`;
  return across >= 1 ? `${fmt(across)}:1` : `1:${fmt(1 / across)}`;
}
