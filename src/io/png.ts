import { alpha, toCss, type Color } from '../engine/color';
import type { RenderGeometry } from '../engine/export/svg';

/** Renders pixels at the given geometry (pixel size + gap) on a canvas. */
export function renderToCanvas(
  pixels: Uint32Array,
  docWidth: number,
  docHeight: number,
  geometry: RenderGeometry,
  background: Color = 0,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = geometry.width;
  canvas.height = geometry.height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  if (alpha(background)) {
    ctx.fillStyle = toCss(background);
    ctx.fillRect(0, 0, geometry.width, geometry.height);
  }
  if (geometry.gap === 0) {
    const src = pixelsToCanvas(pixels, docWidth, docHeight);
    ctx.drawImage(src, 0, 0, geometry.width, geometry.height);
    return canvas;
  }
  const step = geometry.pixelSize + geometry.gap;
  for (let y = 0; y < docHeight; y++) {
    for (let x = 0; x < docWidth; x++) {
      const c = pixels[y * docWidth + x];
      if (!alpha(c)) continue;
      ctx.fillStyle = toCss(c);
      ctx.fillRect(x * step, y * step, geometry.pixelSize, geometry.pixelSize);
    }
  }
  return canvas;
}

/** Fits an image into a square canvas without changing its proportions. */
export function fitCanvasToSquare(
  source: HTMLCanvasElement,
  size: number,
  background: Color = 0,
  logicalWidth = source.width,
  logicalHeight = source.height,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;

  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error('Unable to create export canvas.');
  }

  if (alpha(background)) {
    ctx.fillStyle = toCss(background);
    ctx.fillRect(0, 0, size, size);
  }

  const rawScale = Math.min(size / logicalWidth, size / logicalHeight);
  // Upscale by whole pixels so pixel art stays crisp; pad the remainder around it.
  const scale = rawScale >= 1 ? Math.floor(rawScale) : rawScale;
  const width = Math.max(1, Math.round(logicalWidth * scale));
  const height = Math.max(1, Math.round(logicalHeight * scale));

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(source, Math.floor((size - width) / 2), Math.floor((size - height) / 2), width, height);

  return canvas;
}

/** Add transparent space without rescaling the rendered image. */
export function padCanvas(source: HTMLCanvasElement, width: number, height: number): HTMLCanvasElement {
  if (source.width === width && source.height === height) return source;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')!.drawImage(source, 0, 0);
  return canvas;
}

/** 1:1 canvas of a pixel buffer. */
export function pixelsToCanvas(pixels: Uint32Array, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(width, height);
  new Uint32Array(image.data.buffer).set(pixels);
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export const canvasToBlob = (canvas: HTMLCanvasElement): Promise<Blob> =>
  new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG encoding failed'))), 'image/png'),
  );
