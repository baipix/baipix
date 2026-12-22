import { describe, expect, it } from 'vitest';

import { pack } from '../src/engine/color';
import { createDocument } from '../src/engine/document';
import { addFrame } from '../src/engine/frames';
import { lottieOf } from '../src/engine/export/lottie';

const RED = pack(255, 0, 0);
const BLUE = pack(0, 0, 255);
const HALF_GREEN = pack(0, 255, 0, 128);
const BACKGROUND = pack(20, 30, 40);

type StaticValue<T> = { a: 0; k: T };
type Shape = {
  ty: string;
  p?: StaticValue<number[]>;
  s?: StaticValue<number[]>;
  c?: StaticValue<number[]>;
  o?: StaticValue<number>;
};
type ShapeGroup = { ty: 'gr'; it: Shape[] };
type LottieTestJson = {
  v: string;
  ver: number;
  fr: number;
  w: number;
  h: number;
  ip: number;
  op: number;
  layers: Array<{ ty: number; ip: number; op: number; shapes: ShapeGroup[] }>;
};

const read = (json: string): LottieTestJson => JSON.parse(json) as LottieTestJson;

function frameDoc() {
  const doc = createDocument('Lottie test', 3, 1, 'art');

  doc.render = {
    pixelSize: 2,
    gap: 1,
  };

  const firstFramePixels = [RED, RED, BLUE];
  doc.layers[0].pixels.set(firstFramePixels);

  addFrame(doc, 0);

  const secondFramePixels = [HALF_GREEN, 0, BLUE];
  doc.layers[0].pixels.set(secondFramePixels);

  doc.frames![0].duration = 75;
  doc.frames![1].duration = 150;

  return doc;
}

const rects = (layer: LottieTestJson['layers'][number]) => {
  const shapes = layer.shapes.flatMap((group) => group.it);
  return shapes.filter((shape) => shape.ty === 'rc');
};

describe('lottieOf', () => {
  it('writes one shape layer per frame with 100 FPS timing', () => {
    const json = read(lottieOf(frameDoc()));

    expect(json).toMatchObject({
      ver: 10001,
      fr: 100,
      w: 8,
      h: 2,
      ip: 0,
      op: 23,
    });
    expect(json).toHaveProperty('v', '5.7.0');
    expect(json.layers).toHaveLength(2);
    expect(json.layers.map(({ ty, ip, op }) => ({ ty, ip, op }))).toEqual([
      { ty: 4, ip: 0, op: 8 },
      { ty: 4, ip: 8, op: 23 },
    ]);
  });

  it('uses SVG geometry and groups rectangles by color', () => {
    const json = read(lottieOf(frameDoc()));
    const first = json.layers[0];

    expect(rects(first).map((shape) => shape.p?.k)).toEqual([
      [1, 1],
      [4, 1],
      [7, 1],
    ]);
    expect(rects(first).map((shape) => shape.s?.k)).toEqual([
      [2, 2],
      [2, 2],
      [2, 2],
    ]);
    expect(first.shapes).toHaveLength(2);
    expect(first.shapes.map((group) => group.it.find((shape) => shape.ty === 'fl')?.c?.k)).toEqual([
      [1, 0, 0, 1],
      [0, 0, 1, 1],
    ]);
  });

  it('preserves fill opacity', () => {
    const doc = createDocument('Alpha', 1, 1, 'art');
    doc.layers[0].pixels[0] = HALF_GREEN;

    const json = read(lottieOf(doc));

    expect(json.layers[0].shapes[0]?.it.find((shape) => shape.ty === 'fl')?.o?.k).toBeCloseTo(
      (128 / 255) * 100,
    );
  });

  it('keeps transparent pixels transparent when background is excluded', () => {
    const doc = createDocument('Transparent', 3, 1, 'art');
    doc.layers[0].pixels.set([RED, 0, BLUE]);

    const json = read(lottieOf(doc));

    expect(rects(json.layers[0])).toHaveLength(2);
  });

  it('adds a full-size background while keeping foreground shapes', () => {
    const doc = createDocument('Background', 2, 1, 'art');
    doc.render = { pixelSize: 3, gap: 1 };
    doc.background = BACKGROUND;
    doc.backgroundVisible = true;
    doc.layers[0].pixels[0] = RED;

    const json = read(lottieOf(doc, { includeBackground: true }));
    const shapes = json.layers[0].shapes;
    const background = shapes[shapes.length - 1];
    const backgroundRect = background?.it.find((shape) => shape.ty === 'rc');

    expect(background?.it.find((shape) => shape.ty === 'fl')?.c?.k).toEqual([
      20 / 255,
      30 / 255,
      40 / 255,
      1,
    ]);
    expect(backgroundRect?.p?.k).toEqual([3.5, 1.5]);
    expect(backgroundRect?.s?.k).toEqual([7, 3]);
    expect(rects(json.layers[0])).toHaveLength(2);
  });

  it('supports a single-frame board and preserves activeFrame', () => {
    const doc = createDocument('Single', 1, 1, 'art');
    const before = doc.activeFrame;

    const json = read(lottieOf(doc));

    expect(json.layers).toHaveLength(1);
    expect(json.layers[0]).toMatchObject({ ip: 0, op: 10 });
    expect(doc.activeFrame).toBe(before);
  });

  it('does not change the active frame while exporting an animation', () => {
    const doc = frameDoc();
    const before = doc.activeFrame;

    lottieOf(doc);

    expect(doc.activeFrame).toBe(before);
  });
});
