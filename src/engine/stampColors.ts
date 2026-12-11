import { opaque, type Color } from './color';
import type { PaletteIndex } from './palette';
import type { PixelBlock } from './region';

/** A pixel is visible if its alpha channel is non-zero. */
const isVisible = (pixel: Color): boolean => pixel >>> 24 !== 0;

/**
 * Maps each stamp shade to the nearest color in the current palette.
 */
export function createStampColorMap(variant: PixelBlock, palette: PaletteIndex): Map<Color, Color> {
  const mapped = new Map<Color, Color>();

  for (const pixel of variant.pixels) {
    if (!isVisible(pixel)) continue;

    const sourceColor = opaque(pixel);

    if (!mapped.has(sourceColor)) {
      mapped.set(sourceColor, palette.nearest(sourceColor));
    }
  }

  return mapped;
}
