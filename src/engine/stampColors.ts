import { opaque, toOklab, type Color } from './color';
import type { PaletteIndex } from './palette';
import type { PixelBlock } from './region';

type Direction = -1 | 1;

const DIRECTIONS: readonly Direction[] = [-1, 1];

/** Unique opaque colors of the block, sorted from darkest to lightest (by Oklab L). */
function collectShades(variant: PixelBlock): Color[] {
  const unique = new Set<Color>();

  for (const pixel of variant.pixels) {
    if (pixel >>> 24) unique.add(opaque(pixel));
  }

  const lightness = (color: Color): number => toOklab(color)[0];
  return [...unique].sort((a, b) => lightness(a) - lightness(b));
}

/** Number of shades available on the given side of the anchor. */
function stepsFromAnchor(length: number, anchor: number, dir: Direction): number {
  return dir === -1 ? anchor : length - 1 - anchor;
}

/**
 * Maps a stamp's shades onto the palette ramp around the selected color.
 * The middle source shade becomes the selected color; darker and lighter
 * shades follow the corresponding direction of the same palette ramp.
 */
export function createStampColorMap(
  variant: PixelBlock,
  palette: PaletteIndex,
  baseColor: Color,
): Map<Color, Color> {
  const shades = collectShades(variant);
  const mapped = new Map<Color, Color>();

  if (!shades.length) {
    return mapped;
  }

  const anchor = Math.floor(shades.length / 2);
  const base = palette.nearest(opaque(baseColor));

  mapped.set(shades[anchor], base);

  for (const dir of DIRECTIONS) {
    const steps = stepsFromAnchor(shades.length, anchor, dir);
    let target = base;

    for (let offset = 1; offset <= steps; offset++) {
      target = palette.shade(target, dir, 'ramp') ?? target;
      mapped.set(shades[anchor + dir * offset], target);
    }
  }

  return mapped;
}
