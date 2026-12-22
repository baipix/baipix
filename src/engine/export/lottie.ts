import { alpha, blue, green, red, type Color } from '../color';
import { flattenFrame } from '../composite';
import { hasBackground, type Layer, type PixelDoc } from '../document';
import { DEFAULT_DURATION, celOf, frameCount } from '../frames';
import { colorRects, renderGeometry, type ColorRect, type RenderGeometry } from './svg';

/** 100 FPS gives the timeline the 10 ms precision required by the export. */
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

interface LottieLayerTransform {
  o: LottieValue<number>;
  r: LottieValue<number>;
  p: LottieValue<[number, number, number]>;
  a: LottieValue<[number, number, number]>;
  s: LottieValue<[number, number, number]>;
}

interface LottieShapeLayer {
  ddd: 0;
  ind: number;
  ty: 4;
  nm: string;
  ip: number;
  op: number;
  st: 0;
  ks: LottieLayerTransform;
  shapes: unknown[];
}

interface LottieComposition {
  /** Compatibility marker required by LottieFiles. */
  v: string;
  /** Lottie specification version: 1.0.1 (MMmmpp encoding). */
  ver: number;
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
  const redValue = red(color);
  const greenValue = green(color);
  const blueValue = blue(color);
  const alphaValue = alpha(color);

  const colorName = `Color ${redValue},${greenValue},${blueValue}`;

  const rectangles = rects.map(({ x, y, width, height }) => ({
    ty: 'rc',
    d: 1,
    nm: 'Rectangle',
    p: staticValue([x + width / 2, y + height / 2]),
    s: staticValue([width, height]),
    r: staticValue(0),
  }));

  const fill = {
    ty: 'fl',
    nm: 'Fill',
    c: staticValue([redValue / 255, greenValue / 255, blueValue / 255, 1]),
    o: staticValue((alphaValue / 255) * 100),
    r: 1,
  };

  const items = [...rectangles, fill, shapeTransform()];

  const group = {
    ty: 'gr',
    nm: colorName,
    it: items,
  };

  return group;
}

function groupedShapes(rects: ColorRect[]): unknown[] {
  const rectsByColor = new Map<Color, ColorRect[]>();

  for (const rect of rects) {
    const colorRects = rectsByColor.get(rect.color) ?? [];

    colorRects.push(rect);
    rectsByColor.set(rect.color, colorRects);
  }

  const groups = [];

  for (const [color, colorRects] of rectsByColor) {
    const group = shapeGroup(color, colorRects);
    groups.push(group);
  }

  return groups;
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
  const layer = options.onlyLayer;
  const layerPixels = layer ? celOf(doc, layer, frame).pixels : undefined;

  const onlyLayer = layer && layerPixels ? { ...layer, pixels: layerPixels } : undefined;
  const includeBackground = !onlyLayer && options.includeBackground === true && hasBackground(doc);

  const skipGuides = !onlyLayer;

  const pixels = flattenFrame(doc, frame, {
    includeBackground,
    ...(onlyLayer && { onlyLayer }),
    ...(skipGuides && { skipGuides: true }),
  });

  let rects = colorRects(pixels, doc.width, doc.height, geometry);

  if (includeBackground) {
    // `flattenFrame` composites against the background so blend modes look the same as in Baipix.
    // Remove cells that are exactly the background: the full-size rectangle below covers them and
    // also fills the gaps between pixels, just like the SVG export.
    rects = rects.filter(({ color }) => color !== doc.background);
    rects.push({ color: doc.background, x: 0, y: 0, width: geometry.width, height: geometry.height });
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
  const shapes = frameShapes(doc, frame, geometry, options);

  const layer: LottieShapeLayer = {
    ddd: 0,
    ind: frame + 1,
    ty: 4,
    nm: `Frame ${frame + 1}`,
    ip: start,
    op: end,
    st: 0,
    ks: layerTransform(),
    shapes,
  };

  return layer;
}

/** Builds a standard Lottie JSON animation without changing the document's active frame. */
export function lottieOf(doc: PixelDoc, options: LottieExportOptions = {}): string {
  const geometry = renderGeometry(doc.width, doc.height, doc.render.pixelSize, doc.render.gap);

  const layers: LottieShapeLayer[] = [];
  let time = 0;

  for (let frame = 0; frame < frameCount(doc); frame++) {
    const frameData = doc.frames?.[frame];
    const duration = frameData?.duration ?? DEFAULT_DURATION;

    const frameDuration = durationFrames(duration);
    const end = time + frameDuration;

    const layer = shapeLayer(doc, frame, geometry, time, end, options);

    layers.push(layer);
    time = end;
  }

  const composition: LottieComposition = {
    v: '5.7.0',
    ver: 10001,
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
