import type { Color } from '../color';
import { flattenFrame } from '../composite';
import { hasBackground, type Layer, type PixelDoc } from '../document';
import { DEFAULT_DURATION, celOf, frameCount } from '../frames';
import { colorPathsFromRects, colorRects, renderGeometry, svgDocument, type RenderGeometry } from './svg';

const MS_PER_SECOND = 1000;
const PERCENT_SCALE = 100;
// Six decimal places preserve 10 ms frames even in a 999-frame animation with maximum durations.
const PRECISION = 6;

export interface AnimatedSvgExportOptions {
  /** Include the board background behind the rendered frames. */
  includeBackground?: boolean;
  /** Export only this layer across all animation frames. */
  onlyLayer?: Layer;
}

export interface FrameTiming {
  startPct: number;
  endPct: number;
}

export function formatNumber(value: number): string {
  return String(Number(value.toFixed(PRECISION)));
}

export function frameTimings(durations: number[]): { totalMs: number; timings: FrameTiming[] } {
  const totalMs = durations.reduce((sum, duration) => sum + duration, 0);
  let elapsed = 0;

  const timings = durations.map((duration) => {
    const startPct = (elapsed / totalMs) * PERCENT_SCALE;
    elapsed += duration;
    const endPct = (elapsed / totalMs) * PERCENT_SCALE;

    return { startPct, endPct };
  });

  return { totalMs, timings };
}

function frameKeyframes(index: number, timing: FrameTiming, count: number): string {
  const start = formatNumber(timing.startPct);
  const end = formatNumber(timing.endPct);

  if (index === 0) {
    return `@keyframes k0 { 0% { opacity: 1; } ${end}% { opacity: 0; } 100% { opacity: 0; } }`;
  }

  if (index === count - 1) {
    return `@keyframes k${index} { 0% { opacity: 0; } ${start}% { opacity: 1; } 100% { opacity: 1; } }`;
  }

  return `@keyframes k${index} { 0% { opacity: 0; } ${start}% { opacity: 1; } ${end}% { opacity: 0; } 100% { opacity: 0; } }`;
}

function animationStyle(timings: FrameTiming[], totalMs: number): string {
  const totalSeconds = formatNumber(totalMs / MS_PER_SECOND);
  const count = timings.length;

  const lines = [
    '<style><![CDATA[',
    `.f { opacity: 0; animation-duration: ${totalSeconds}s; animation-timing-function: steps(1, end); animation-iteration-count: infinite; }`,
    // Keep the first frame visible at rest for Figma, static viewers and reduced motion.
    '.f0 { opacity: 1; }',
    ...timings.map((_, index) => `.f${index} { animation-name: k${index}; }`),
    ...timings.map((timing, index) => frameKeyframes(index, timing, count)),
    '@media (prefers-reduced-motion: reduce) { .f { animation: none; } }',
    ']]></style>',
  ];

  return lines.join('\n');
}

export function framePaths(
  doc: PixelDoc,
  frame: number,
  geometry: RenderGeometry,
  includeBackground: boolean,
  options: AnimatedSvgExportOptions,
): string[] {
  const layer = options.onlyLayer;
  const layerPixels = layer ? celOf(doc, layer, frame).pixels : undefined;

  const onlyLayer = layer && layerPixels ? { ...layer, pixels: layerPixels } : undefined;
  const skipGuides = !onlyLayer;

  const pixels = flattenFrame(doc, frame, {
    includeBackground,
    ...(onlyLayer && { onlyLayer }),
    ...(skipGuides && { skipGuides: true }),
  });

  let rects = colorRects(pixels, doc.width, doc.height, geometry);

  if (includeBackground) {
    // `flattenFrame` composites against the background so blend modes match Baipix.
    // Remove cells equal to the background: the root rect covers them and fills gaps too.
    rects = rects.filter(({ color }) => color !== doc.background);
  }

  return colorPathsFromRects(rects);
}

/** Builds a self-contained animated SVG using CSS keyframes without changing the active frame. */
export function animatedSvgOf(doc: PixelDoc, options: AnimatedSvgExportOptions = {}): string {
  const geometry = renderGeometry(doc.width, doc.height, doc.render.pixelSize, doc.render.gap);
  const count = frameCount(doc);
  const includeBackground = !options.onlyLayer && options.includeBackground === true && hasBackground(doc);
  const background: Color = includeBackground ? doc.background : 0;

  if (count === 1) {
    const paths = framePaths(doc, 0, geometry, includeBackground, options);
    return svgDocument(geometry, background, paths);
  }

  const durations = Array.from(
    { length: count },
    (_, frame) => doc.frames?.[frame]?.duration ?? DEFAULT_DURATION,
  );
  const { totalMs, timings } = frameTimings(durations);

  const frameGroups = Array.from({ length: count }, (_, frame) => {
    const paths = framePaths(doc, frame, geometry, includeBackground, options);

    if (!paths.length) {
      return `<g class="f f${frame}"/>`;
    }

    return [`<g class="f f${frame}">`, ...paths.map((path) => `  ${path}`), '</g>'].join('\n');
  });

  return svgDocument(geometry, background, [animationStyle(timings, totalMs), ...frameGroups]);
}
