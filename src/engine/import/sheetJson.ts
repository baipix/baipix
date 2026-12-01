import { MAX_SIZE } from '../document';
import { DEFAULT_DURATION, MAX_FRAMES } from '../frames';
import type { ImportedFrame } from './frames';

/** One frame of a sheet's data file: where it is on the sheet, and where it goes in its cell. */
export interface SheetFrame {
  /** Its rectangle on the sheet. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Where that rectangle sits in the frame, when the exporter trimmed its empty border. */
  offsetX: number;
  offsetY: number;
  /** The frame's size before trimming. */
  sourceW: number;
  sourceH: number;
  /** In milliseconds, when the file has it. */
  duration?: number;
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/**
 * Reads the data file that comes with a sprite sheet, in the TexturePacker / Aseprite format, as a
 * "hash" (frames by name) or an "array": each frame's rectangle, its place before trimming and its
 * duration. Returns null when it isn't one, or when frames are rotated on the sheet (not read).
 */
export function parseSheetJson(text: string): SheetFrame[] | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  const raw = (data as { frames?: unknown })?.frames;
  const entries = Array.isArray(raw) ? raw : raw && typeof raw === 'object' ? Object.values(raw) : null;
  if (!entries?.length) return null;
  const frames: SheetFrame[] = [];
  for (const entry of entries as Record<string, unknown>[]) {
    if (!entry || typeof entry !== 'object' || entry.rotated === true) return null;
    const f = entry.frame as Record<string, unknown> | undefined;
    const x = num(f?.x);
    const y = num(f?.y);
    const w = num(f?.w);
    const h = num(f?.h);
    if (x === null || y === null || w === null || h === null || w < 1 || h < 1) return null;
    const sprite = entry.spriteSourceSize as Record<string, unknown> | undefined;
    const source = entry.sourceSize as Record<string, unknown> | undefined;
    const duration = num(entry.duration);
    frames.push({
      x,
      y,
      w,
      h,
      offsetX: num(sprite?.x) ?? 0,
      offsetY: num(sprite?.y) ?? 0,
      sourceW: num(source?.w) ?? w,
      sourceH: num(source?.h) ?? h,
      ...(duration !== null && duration > 0 && { duration }),
    });
  }
  return frames;
}

/** A sheet cut by its data file: the frames, their cells' size, and where each was on the sheet. */
export interface SheetSlice {
  cellWidth: number;
  cellHeight: number;
  frames: ImportedFrame[];
  rects: { x: number; y: number; w: number; h: number }[];
}

/**
 * Cuts the sheet into frames as its data file says, each trimmed piece put back at its place in a
 * cell the size of the largest frame. `scale` is how many sheet pixels make one art pixel, when the
 * sheet was exported enlarged and brought back to its real pixels: the file's numbers are divided
 * by it. Returns null when the file doesn't fit the sheet.
 */
export function sliceSheetFrames(
  pixels: Uint32Array,
  width: number,
  height: number,
  sheet: readonly SheetFrame[],
  scale = 1,
  fallbackDuration = DEFAULT_DURATION,
): SheetSlice | null {
  const whole = (v: number) => {
    const r = v / scale;
    return Number.isInteger(r) ? r : null;
  };
  const scaled = sheet.slice(0, MAX_FRAMES).map((f) => {
    const values = [f.x, f.y, f.w, f.h, f.offsetX, f.offsetY, f.sourceW, f.sourceH].map(whole);
    return values.includes(null) ? null : { values: values as number[], duration: f.duration };
  });
  if (scaled.includes(null)) return null;
  const items = scaled as { values: number[]; duration?: number }[];
  const cellWidth = Math.max(...items.map(({ values }) => values[6]));
  const cellHeight = Math.max(...items.map(({ values }) => values[7]));
  if (cellWidth > MAX_SIZE || cellHeight > MAX_SIZE) return null;
  const frames: ImportedFrame[] = [];
  const rects: SheetSlice['rects'] = [];
  for (const { values, duration } of items) {
    const [x, y, w, h, ox, oy] = values;
    if (x < 0 || y < 0 || x + w > width || y + h > height) return null;
    rects.push({ x, y, w, h });
    const cell = new Uint32Array(cellWidth * cellHeight);
    for (let row = 0; row < h; row++) {
      const ty = oy + row;
      if (ty < 0 || ty >= cellHeight) continue;
      for (let col = 0; col < w; col++) {
        const tx = ox + col;
        if (tx < 0 || tx >= cellWidth) continue;
        cell[ty * cellWidth + tx] = pixels[(y + row) * width + x + col];
      }
    }
    frames.push({ pixels: cell, duration: duration ?? fallbackDuration });
  }
  return { cellWidth, cellHeight, frames, rects };
}
