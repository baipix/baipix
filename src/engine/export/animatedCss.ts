import { alpha, type Color } from '../color';
import { flattenFrame } from '../composite';
import { hasBackground, type Layer, type PixelDoc } from '../document';
import { DEFAULT_DURATION, celOf, frameCount } from '../frames';
import { framePaths } from './animatedSvg';
import { renderGeometry, svgDocument } from './svg';

export interface AnimatedCssOptions {
  /** Include the board background behind the rendered frames. */
  includeBackground?: boolean;
  /** Export only this layer across all animation frames. */
  onlyLayer?: Layer;
}

/** Frame strip and timing metadata for generating animated CSS. */
export interface CssAnimationInput {
  /** Width of a single rendered frame in pixels. */
  width: number;
  /** Height of a single rendered frame in pixels. */
  height: number;
  frameCount: number;
  durations: number[];
  /** Self-contained SVG holding every frame side by side horizontally. */
  stripSvg: string;
  /** Color frequencies across every frame, for CSS custom properties. */
  colorCounts: Map<Color, number>;
}

function frameColors(
  doc: PixelDoc,
  count: number,
  includeBackground: boolean,
  options: AnimatedCssOptions,
): Map<Color, number> {
  const counts = new Map<Color, number>();
  const layer = options.onlyLayer;

  for (let frame = 0; frame < count; frame++) {
    // When exporting a single layer, use its pixels from this frame
    const frameLayer = layer ? { ...layer, pixels: celOf(doc, layer, frame).pixels } : undefined;

    // Guides are skipped only when flattening the whole picture
    const pixels = flattenFrame(doc, frame, {
      includeBackground,
      ...(frameLayer ? { onlyLayer: frameLayer } : { skipGuides: true }),
    });

    for (const color of pixels) {
      if (!alpha(color)) continue;
      counts.set(color, (counts.get(color) ?? 0) + 1);
    }
  }

  return counts;
}

/** Builds a horizontal SVG sprite strip and timing metadata for an animated board. */
export function cssSpriteStripOf(
  doc: PixelDoc,
  options: AnimatedCssOptions = {},
): CssAnimationInput | undefined {
  const count = frameCount(doc);

  // A single frame has nothing to animate
  if (count <= 1) {
    return undefined;
  }

  const geometry = renderGeometry(doc.width, doc.height, doc.render.pixelSize, doc.render.gap);
  const includeBackground = !options.onlyLayer && options.includeBackground === true && hasBackground(doc);
  const background: Color = includeBackground ? doc.background : 0;

  const durations = Array.from(
    { length: count },
    (_, frame) => doc.frames?.[frame]?.duration ?? DEFAULT_DURATION,
  );

  // One SVG group per frame, placed side by side
  const groups = Array.from({ length: count }, (_, frame) => {
    const paths = framePaths(doc, frame, geometry, includeBackground, options);

    if (!paths.length) {
      return '';
    }

    const offsetX = frame * geometry.width;
    const open = offsetX === 0 ? '<g>' : `<g transform="translate(${offsetX}, 0)">`;

    return [open, ...paths.map((path) => `  ${path}`), '</g>'].join('\n');
  }).filter(Boolean);

  const stripSvg = svgDocument({ ...geometry, width: geometry.width * count }, background, groups);
  const colorCounts = frameColors(doc, count, includeBackground, options);
  const { width, height } = geometry;

  return { width, height, frameCount: count, durations, stripSvg, colorCounts };
}
