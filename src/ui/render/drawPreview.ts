import { alpha, toCss } from '../../engine/color';
import type { PixelDoc } from '../../engine/document';
import type { Point } from '../../engine/math';
import { checkerPattern, type Theme } from './theme';

const MIN_CHECKER_CELL = 3;
const CHECKER_CELL_CSS = 5;
const MIN_GAP_SCALE = 3;
const MAX_GAP_PIXELS = 16_384;

export interface FlattenedArt {
  pixels: Uint32Array;
  image: HTMLCanvasElement;
}

export interface FittedRect {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Applied scale factor in device pixels per art pixel. */
  f: number;
  /** Fit scale factor before any extra zoom percentage. */
  fitted: number;
  /** Whole-pixel scale floor. */
  k: number;
}

/**
 * Copies flattened RGBA pixels into an offscreen canvas ready for nearest-neighbor scaling.
 */
export function createFlattenedCanvas(pixels: Uint32Array, width: number, height: number): HTMLCanvasElement {
  const image = document.createElement('canvas');
  image.width = width;
  image.height = height;

  const data = new ImageData(width, height);
  new Uint32Array(data.data.buffer).set(pixels);
  image.getContext('2d')!.putImageData(data, 0, 0);

  return image;
}

/**
 * Computes the fitted rectangle and scale for drawing a document inside a canvas.
 */
export function fitDocRect(
  canvasWidth: number,
  canvasHeight: number,
  docWidth: number,
  docHeight: number,
  padding: number,
  zoom: number | null = null,
  center: Point | null = null,
): FittedRect {
  // Fit: the largest whole scale that shows the whole drawing (or smaller, for big ones).
  const fit = Math.min((canvasWidth - padding) / docWidth, (canvasHeight - padding) / docHeight);
  // Zooms are relative to the fit: 200% shows the drawing twice as large as fitted.
  const fitted = fit >= 1 ? Math.floor(fit) : fit;
  const f = zoom === null ? fitted : fitted * (zoom / 100);
  const at = center ?? { x: docWidth / 2, y: docHeight / 2 };
  const w = docWidth * f;
  const h = docHeight * f;
  const x = Math.round(zoom === null ? (canvasWidth - w) / 2 : canvasWidth / 2 - at.x * f);
  const y = Math.round(zoom === null ? (canvasHeight - h) / 2 : canvasHeight / 2 - at.y * f);

  return { x, y, w, h, f, fitted, k: Math.floor(f) };
}

/**
 * Draws a document's transparency checkerboard, background, and flattened artwork into the fitted rectangle.
 */
export function drawDocArtwork(
  ctx: CanvasRenderingContext2D,
  doc: PixelDoc,
  flat: FlattenedArt,
  rect: FittedRect,
  dpr: number,
  theme: Theme,
): void {
  const { x, y, w, h, f, k } = rect;

  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = checkerPattern(
    ctx,
    Math.max(MIN_CHECKER_CELL, Math.round(CHECKER_CELL_CSS * dpr)),
    theme.checkA,
    theme.checkB,
  );
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  if (doc.backgroundVisible && alpha(doc.background) > 0) {
    ctx.fillStyle = toCss(doc.background);
    ctx.fillRect(x, y, w, h);
  }

  const { gap, pixelSize } = doc.render;
  const shouldDrawGaps = gap > 0 && k >= MIN_GAP_SCALE && k === f && doc.width * doc.height <= MAX_GAP_PIXELS;

  if (!shouldDrawGaps) {
    ctx.drawImage(flat.image, x, y, w, h);
    return;
  }

  // Draw the render gap as it will be exported.
  const gp = Math.max(1, Math.round((k * gap) / (pixelSize + gap)));
  const size = Math.max(1, k - gp);

  for (let py = 0; py < doc.height; py++) {
    for (let px = 0; px < doc.width; px++) {
      const color = flat.pixels[py * doc.width + px];
      if (!alpha(color)) continue;

      ctx.fillStyle = toCss(color);
      ctx.fillRect(x + px * k, y + py * k, size, size);
    }
  }
}
