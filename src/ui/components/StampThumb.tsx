import { useMemo } from 'react';
import { opaque, toCss } from '../../engine/color';
import type { PaletteIndex } from '../../engine/palette';
import type { NatureStampPreset } from '../../engine/stampBrushes';
import { createStampColorMap } from '../../engine/stampColors';

/** One stamp, its first shape centered in a square: a tile of the Stamp tool's picker. */
export function StampThumb({
  preset,
  size = 32,
  palette,
  paletteColors = false,
}: {
  preset: NatureStampPreset;
  size?: number;
  palette?: PaletteIndex;
  paletteColors?: boolean;
}) {
  const variant = preset.variants[0];
  const side = Math.max(variant.width, variant.height);
  const offsetX = Math.floor((side - variant.width) / 2);
  const offsetY = Math.floor((side - variant.height) / 2);

  const colorMap = useMemo(
    () => (paletteColors && palette ? createStampColorMap(variant, palette) : null),
    [paletteColors, palette, variant],
  );

  const pixels = [];
  for (let y = 0; y < variant.height; y++) {
    for (let x = 0; x < variant.width; x++) {
      const sourceColor = variant.pixels[y * variant.width + x];
      if (!(sourceColor >>> 24)) continue;

      const remappedColor = colorMap?.get(opaque(sourceColor));
      const color = remappedColor ?? sourceColor;

      pixels.push(
        <rect
          key={y * variant.width + x}
          x={offsetX + x}
          y={offsetY + y}
          width={1}
          height={1}
          fill={toCss(color)}
        />,
      );
    }
  }

  return (
    <svg
      className="stamp-thumb"
      width={size}
      height={size}
      viewBox={`0 0 ${side} ${side}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {pixels}
    </svg>
  );
}
