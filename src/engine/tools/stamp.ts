import { opaque, type Color } from '../color';
import type { Point } from '../math';
import type { PixelBlock } from '../region';
import { createStampColorMap } from '../stampColors';
import { followPointer, mirrorsOf, setPixel, strokeColors } from './paint';
import type { Stroke, Tool } from './types';

function stampColorMapFor(s: Stroke, variant: PixelBlock): Map<Color, Color> | null {
  if (!s.options.stampPaletteColors) {
    return null;
  }

  let maps = s.scratch.stampColorMaps as Map<PixelBlock, Map<Color, Color>> | undefined;

  if (!maps) {
    maps = new Map();
    s.scratch.stampColorMaps = maps;
  }

  let colorMap = maps.get(variant);

  if (!colorMap) {
    colorMap = createStampColorMap(variant, s.palette, strokeColors(s)[0]);
    maps.set(variant, colorMap);
  }

  return colorMap;
}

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

  const colorMap = stampColorMapFor(s, variant);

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

      const pixelIndex = sy * variant.width + sx;
      const sourceColor = variant.pixels[pixelIndex];

      if (!(sourceColor >>> 24)) continue;

      const remappedColor = colorMap?.get(opaque(sourceColor));
      const color = remappedColor ?? sourceColor;

      const x = p.x - ox + bx;
      const y = p.y - oy + by;

      for (const m of mirrorsOf(s, x, y)) {
        setPixel(s, m.x, m.y, color);
      }
    }
  }
}

/**
 * Places Nature Stamps at regular intervals along the stroke.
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

/** The Stamp tool: a click places one stamp, a drag places a series, spaced by the density. */
export const stampTool: Tool = {
  id: 'stamp',
  editsPixels: true,
  onDown: (s, p) => paintNatureStamp(s, p),
  onMove: (s, p) => followPointer(s, p, (q) => paintNatureStamp(s, q)),
};
