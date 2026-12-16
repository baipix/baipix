import { alpha, blue, green, red, type Color } from '../color';
import { flattenFrame } from '../composite';
import { hasBackground, type Layer, type PixelDoc } from '../document';
import { DEFAULT_DURATION, celOf, frameCount } from '../frames';
import { colorRects, renderGeometry, type ColorRect, type RenderGeometry } from './svg';

const FPS = 100;
const MS_PER_FRAME = 1000 / FPS;

export interface LottieExportOptions {
  /** Include the board background behind the rendered shapes. */
  includeBackground?: boolean;
  /** Export only this layer across all animation frames. */
  onlyLayer?: Layer;
}

interface LottieValue<T> {
  a: 0;
  k: T;
}

interface LottieShapeLayer {
  ddd: 0;
  ind: number;
  ty: 4;
  nm: string;
  ip: number;
  op: number;
  st: 0;
  ks: {
    o: LottieValue<number>;
    r: LottieValue<number>;
    p: LottieValue<[number, number, number]>;
    a: LottieValue<[number, number, number]>;
    s: LottieValue<[number, number, number]>;
  };
  shapes: unknown[];
}

interface LottieComposition {
  v: string;
  fr: number;
  ip: number;
  op: number;
  w: number;
  h: number;
  nm: string;
  ddd: 0;
  assets: never[];
  layers: LottieShapeLayer[];
}

const staticValue = <T>(k: T): LottieValue<T> => ({ a: 0, k });

const layerTransform = (): LottieShapeLayer['ks'] => ({
  o: staticValue(100),
  r: staticValue(0),
  p: staticValue([0, 0, 0]),
  a: staticValue([0, 0, 0]),
  s: staticValue([100, 100, 100]),
});

const shapeTransform = () => ({
  ty: 'tr',
  p: staticValue([0, 0]),
  a: staticValue([0, 0]),
  s: staticValue([100, 100]),
  r: staticValue(0),
  o: staticValue(100),
  sk: staticValue(0),
  sa: staticValue(0),
});

function shapeGroup(color: Color, rects: ColorRect[]): unknown {
  return {
    ty: 'gr',
    nm: `Color ${red(color)},${green(color)},${blue(color)}`,
    it: [
      ...rects.map(({ x, y, width, height }) => ({
        ty: 'rc',
        d: 1,
        nm: 'Rectangle',
        p: staticValue([x + width / 2, y + height / 2]),
        s: staticValue([width, height]),
        r: staticValue(0),
      })),
      {
        ty: 'fl',
        nm: 'Fill',
        c: staticValue([red(color) / 255, green(color) / 255, blue(color) / 255, 1]),
        o: staticValue((alpha(color) / 255) * 100),
        r: 1,
      },
      shapeTransform(),
    ],
  };
}

function groupedShapes(rects: ColorRect[]): unknown[] {
  const byColor = new Map<Color, ColorRect[]>();
  for (const rect of rects) {
    const sameColor = byColor.get(rect.color);
    if (sameColor) sameColor.push(rect);
    else byColor.set(rect.color, [rect]);
  }
  return [...byColor].map(([color, colorRects]) => shapeGroup(color, colorRects));
}

function durationFrames(ms: number): number {
  return Math.max(1, Math.round(ms / MS_PER_FRAME));
}

function frameShapes(
  doc: PixelDoc,
  frame: number,
  geometry: RenderGeometry,
  options: LottieExportOptions,
): unknown[] {
  const onlyLayer = options.onlyLayer
    ? { ...options.onlyLayer, pixels: celOf(doc, options.onlyLayer, frame).pixels }
    : undefined;
  const includeBackground = !onlyLayer && options.includeBackground === true && hasBackground(doc);
  const pixels = flattenFrame(doc, frame, {
    includeBackground,
    ...(onlyLayer && { onlyLayer }),
    ...(!onlyLayer && { skipGuides: true }),
  });
  let rects = colorRects(pixels, doc.width, doc.height, geometry);

  if (includeBackground) {
    // `flattenFrame` composites against the background so blend modes look the same as in Baipix.
    // Remove cells that are exactly the background: the full-size rectangle below covers them and
    // also fills the gaps between pixels, just like the SVG export.
    rects = rects.filter(({ color }) => color !== doc.background);
    rects.unshift({ color: doc.background, x: 0, y: 0, width: geometry.width, height: geometry.height });
  }

  return groupedShapes(rects);
}

function shapeLayer(
  doc: PixelDoc,
  frame: number,
  geometry: RenderGeometry,
  start: number,
  end: number,
  options: LottieExportOptions,
): LottieShapeLayer {
  return {
    ddd: 0,
    ind: frame + 1,
    ty: 4,
    nm: `Frame ${frame + 1}`,
    ip: start,
    op: end,
    st: 0,
    ks: layerTransform(),
    shapes: frameShapes(doc, frame, geometry, options),
  };
}

/** Builds a standard Lottie JSON animation without changing the document's active frame. */
export function lottieOf(doc: PixelDoc, options: LottieExportOptions = {}): string {
  const geometry = renderGeometry(doc.width, doc.height, doc.render.pixelSize, doc.render.gap);
  const layers: LottieShapeLayer[] = [];
  let time = 0;

  for (let frame = 0; frame < frameCount(doc); frame++) {
    const duration = doc.frames?.[frame].duration ?? DEFAULT_DURATION;
    const end = time + durationFrames(duration);
    layers.push(shapeLayer(doc, frame, geometry, time, end, options));
    time = end;
  }

  const composition: LottieComposition = {
    v: '5.7.15',
    fr: FPS,
    ip: 0,
    op: time,
    w: geometry.width,
    h: geometry.height,
    nm: doc.name,
    ddd: 0,
    assets: [],
    layers,
  };

  return JSON.stringify(composition);
}
