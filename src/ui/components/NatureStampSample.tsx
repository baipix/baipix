import { toCss } from '../../engine/color';
import type { NatureStampPreset } from '../../engine/stampBrushes';

/**
 * Renders a compact SVG preview of a Nature Stamp preset,
 * using its pixel variants in a sample stroke.
 */
export function NatureStampSample({ preset }: { preset: NatureStampPreset }) {
  const { variants } = preset;
  const count = 5;

  const spacing = Math.max(...variants.map((v) => Math.max(v.width, v.height)));
  const viewBox = `0 0 ${spacing * count} ${spacing}`;

  const renderPixel = (
    variant: NatureStampPreset['variants'][number],
    stampIndex: number,
    pixelIndex: number,
  ) => {
    const flipX = stampIndex % 2 === 1;
    const flipY = preset.allowVerticalFlip && stampIndex % 3 === 2;

    const offsetX = stampIndex * spacing + Math.floor((spacing - variant.width) / 2);
    const offsetY = Math.floor((spacing - variant.height) / 2);

    const x = pixelIndex % variant.width;
    const y = Math.floor(pixelIndex / variant.width);

    const sourceX = flipX ? variant.width - 1 - x : x;
    const sourceY = flipY ? variant.height - 1 - y : y;

    const color = variant.pixels[sourceY * variant.width + sourceX];
    const isTransparent = !(color >>> 24);

    if (isTransparent) {
      return null;
    }

    return (
      <rect
        key={`${stampIndex}-${pixelIndex}`}
        x={offsetX + x}
        y={offsetY + y}
        width={1}
        height={1}
        fill={toCss(color)}
      />
    );
  };

  const stamps = Array.from({ length: count }, (_, stampIndex) => {
    const variant = variants[stampIndex % variants.length];

    return Array.from({ length: variant.pixels.length }, (_, pixelIndex) =>
      renderPixel(variant, stampIndex, pixelIndex),
    );
  });

  return (
    <svg width={120} height={24} viewBox={viewBox} shapeRendering="crispEdges">
      {stamps}
    </svg>
  );
}
