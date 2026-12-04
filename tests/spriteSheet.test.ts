import { describe, expect, it } from 'vitest';

import { pack } from '../src/engine/color';
import { composeSpriteSheet, nextPowerOfTwo, spriteSheetGrid, spriteSheetOutputSize } from '../src/engine/export/spriteSheet';
import { spriteSheetJson } from '../src/engine/export/layers';
import { createAnimatedDocument, sliceSpriteSheet } from '../src/engine/import/frames';

const RED = pack(255, 0, 0);
const GREEN = pack(0, 255, 0);
const BLUE = pack(0, 0, 255);

describe('spriteSheetGrid', () => {
  it('places all items in one row by default', () => {
    expect(spriteSheetGrid(3, null, 4, 2)).toEqual({
      columns: 3,
      rows: 1,
      width: 12,
      height: 2,
    });
  });

  it('calculates rows from the requested number of columns', () => {
    expect(spriteSheetGrid(5, 2, 4, 3)).toEqual({
      columns: 2,
      rows: 3,
      width: 8,
      height: 9,
    });
  });

  it('never makes more columns than items', () => {
    expect(spriteSheetGrid(3, 10, 4, 2)).toEqual({
      columns: 3,
      rows: 1,
      width: 12,
      height: 2,
    });
  });

  it('creates one column when requested', () => {
    expect(spriteSheetGrid(5, 1, 4, 4)).toEqual({
      columns: 1,
      rows: 5,
      width: 4,
      height: 20,
    });
  });

  it('rejects an empty sprite sheet', () => {
    expect(() => spriteSheetGrid(0, null, 4, 2)).toThrow('A sprite sheet must contain at least one item.');
  });

  it('rejects invalid dimensions', () => {
    expect(() => spriteSheetGrid(2, null, 0, 2)).toThrow(
      'Sprite sheet dimensions must be positive integers.',
    );
  });

  it('rejects invalid column counts', () => {
    expect(() => spriteSheetGrid(3, 0, 4, 2)).toThrow('Columns must be a positive integer.');
  });
});

describe('composeSpriteSheet', () => {
  it('places items from left to right in their original order', () => {
    const items = [Uint32Array.from([RED, 0]), Uint32Array.from([0, BLUE]), Uint32Array.from([GREEN, 0])];

    const sheet = composeSpriteSheet(items, 2, 1);

    expect(sheet.width).toBe(6);
    expect(sheet.height).toBe(1);
    expect(Array.from(sheet.pixels)).toEqual([RED, 0, 0, BLUE, GREEN, 0]);
  });

  it('places items in the requested number of columns', () => {
    const items = [Uint32Array.from([RED, 0]), Uint32Array.from([0, BLUE]), Uint32Array.from([GREEN, 0])];

    const sheet = composeSpriteSheet(items, 2, 1, 2);

    expect(sheet.width).toBe(4);
    expect(sheet.height).toBe(2);
    expect(Array.from(sheet.pixels)).toEqual([RED, 0, 0, BLUE, GREEN, 0, 0, 0]);
  });

  it('rejects items with incorrect dimensions', () => {
    const items = [Uint32Array.from([RED, 0]), Uint32Array.from([BLUE])];

    expect(() => composeSpriteSheet(items, 2, 1)).toThrow(
      'Sprite sheet item pixel buffer does not match document dimensions.',
    );
  });
});

describe('sliceSpriteSheet & createAnimatedDocument', () => {
  it('round-trips composed sprite sheets into animated document frames', () => {
    const items = [
      Uint32Array.from([RED, 0, 0, RED]),
      Uint32Array.from([0, GREEN, GREEN, 0]),
      Uint32Array.from([BLUE, BLUE, 0, 0]),
    ];
    const sheet = composeSpriteSheet(items, 2, 2, 2);

    const sliced = sliceSpriteSheet(sheet.pixels, sheet.width, sheet.height, 2, 2, 2, 2);
    expect(sliced).toHaveLength(4);
    expect(Array.from(sliced[0])).toEqual(Array.from(items[0]));
    expect(Array.from(sliced[1])).toEqual(Array.from(items[1]));
    expect(Array.from(sliced[2])).toEqual(Array.from(items[2]));
    expect(Array.from(sliced[3])).toEqual([0, 0, 0, 0]);

    const doc = createAnimatedDocument(
      'walk',
      2,
      2,
      sliced.slice(0, 3).map((pixels, idx) => ({ pixels, duration: 100 + idx * 50 })),
    );
    expect(doc.width).toBe(2);
    expect(doc.height).toBe(2);
    expect(doc.frames?.map((f) => f.duration)).toEqual([100, 150, 200]);
    expect(doc.activeFrame).toBe(0);
    expect(Array.from(doc.layers[0].pixels)).toEqual(Array.from(items[0]));
    expect(doc.layers[0].cels?.[0]).toBeNull();
    expect(Array.from(doc.layers[0].cels?.[1]?.pixels ?? [])).toEqual(Array.from(items[1]));
    expect(Array.from(doc.layers[0].cels?.[2]?.pixels ?? [])).toEqual(Array.from(items[2]));
  });

  it('rejects sprite sheet grids exceeding the image dimensions', () => {
    const pixels = new Uint32Array(4 * 4);
    expect(() => sliceSpriteSheet(pixels, 4, 4, 3, 2, 2, 2)).toThrow(
      'Sprite sheet grid exceeds the image dimensions.',
    );
  });

  it('gives each frame cel an independent pixel copy so edits do not leak', () => {
    const frameA = Uint32Array.from([RED, 0, 0, RED]);
    const frameB = Uint32Array.from([RED, 0, 0, RED]);
    const frameC = Uint32Array.from([BLUE, 0, 0, BLUE]);
    const frameD = Uint32Array.from([BLUE, 0, 0, BLUE]);

    const doc = createAnimatedDocument('isolated', 2, 2, [
      { pixels: frameA, duration: 100 },
      { pixels: frameB, duration: 100 },
      { pixels: frameC, duration: 100 },
      { pixels: frameD, duration: 100 },
    ]);

    expect(doc.layers[0].cels?.[1]?.pixels).not.toBe(doc.layers[0].pixels);
    expect(Array.from(doc.layers[0].cels?.[1]?.pixels ?? [])).toEqual(Array.from(frameB));
    expect(doc.layers[0].cels?.[2]?.pixels).not.toBe(doc.layers[0].pixels);
    expect(doc.layers[0].cels?.[3]?.pixels).not.toBe(doc.layers[0].cels?.[2]?.pixels);
    expect(Array.from(doc.layers[0].cels?.[3]?.pixels ?? [])).toEqual(Array.from(frameD));
  });
});

describe('sprite sheet spacing, outer padding, and power-of-two sizing', () => {
  it('computes nextPowerOfTwo and rejects non-positive inputs', () => {
    expect(nextPowerOfTwo(1)).toBe(1);
    expect(nextPowerOfTwo(3)).toBe(4);
    expect(nextPowerOfTwo(64)).toBe(64);
    expect(nextPowerOfTwo(65)).toBe(128);
    expect(() => nextPowerOfTwo(0)).toThrow('Power-of-two target must be a positive integer.');
  });

  it('adds transparent spacing between cells and outer padding around the sheet', () => {
    const items = [Uint32Array.from([RED]), Uint32Array.from([GREEN]), Uint32Array.from([BLUE])];
    const sheet = composeSpriteSheet(items, 1, 1, 2, { spacing: 1, padding: 1 });

    // 2 cols of 1px + 1px spacing + 2*1px padding = 5px wide; 2 rows = 5px tall
    expect(sheet.width).toBe(5);
    expect(sheet.height).toBe(5);
    expect(sheet.pixels[1 * 5 + 1]).toBe(RED);
    expect(sheet.pixels[1 * 5 + 2]).toBe(0); // spacing
    expect(sheet.pixels[1 * 5 + 3]).toBe(GREEN);
    expect(sheet.pixels[2 * 5 + 1]).toBe(0); // row spacing
    expect(sheet.pixels[3 * 5 + 1]).toBe(BLUE);
    expect(sheet.pixels[0]).toBe(0); // outer padding
  });

  it('pads sheet dimensions to powers of two and writes matching JSON rectangles', () => {
    const items = [Uint32Array.from([RED]), Uint32Array.from([GREEN]), Uint32Array.from([BLUE])];
    const sheet = composeSpriteSheet(items, 1, 1, 2, { spacing: 1, padding: 1, powerOfTwo: true });

    expect(sheet.width).toBe(8);
    expect(sheet.height).toBe(8);
    expect(sheet.pixels[1 * 8 + 1]).toBe(RED);
    expect(sheet.pixels[1 * 8 + 3]).toBe(GREEN);
    expect(sheet.pixels[3 * 8 + 1]).toBe(BLUE);

    const parsed = JSON.parse(
      spriteSheetJson(
        'walk.png',
        ['f0', 'f1', 'f2'],
        2,
        { width: 1, height: 1 },
        0,
        { width: sheet.width, height: sheet.height },
        '0.8.1',
        [100, 100, 100],
        { spacing: 1, padding: 1 },
      ),
    );
    expect(parsed.meta.size).toEqual({ w: 8, h: 8 });
    expect(parsed.frames.f0.frame).toEqual({ x: 1, y: 1, w: 1, h: 1 });
    expect(parsed.frames.f1.frame).toEqual({ x: 3, y: 1, w: 1, h: 1 });
    expect(parsed.frames.f2.frame).toEqual({ x: 1, y: 3, w: 1, h: 1 });
  });

  it.each([2, 3])('matches scaled sprite rectangles at pixel size %i with gaps', (pixelSize) => {
    const items = [Uint32Array.from([RED]), Uint32Array.from([GREEN]), Uint32Array.from([BLUE])];
    const layout = { spacing: 2, padding: 1 };
    const sheet = composeSpriteSheet(items, 1, 1, 2, layout);
    const gap = 1;
    const stride = pixelSize + gap;
    const width = sheet.width * stride - gap;
    const height = sheet.height * stride - gap;
    const parsed = JSON.parse(
      spriteSheetJson(
        'walk.png',
        ['f0', 'f1', 'f2'],
        2,
        { width: pixelSize, height: pixelSize },
        gap,
        { width, height },
        '0.8.1',
        [100, 100, 100],
        { ...layout, pixelSize },
      ),
    );

    for (const [index, name] of ['f0', 'f1', 'f2'].entries()) {
      const frame = parsed.frames[name].frame;
      expect(frame).toEqual({
        x: (1 + (index % 2) * 3) * stride,
        y: (1 + Math.floor(index / 2) * 3) * stride,
        w: pixelSize,
        h: pixelSize,
      });
      expect(sheet.pixels[(frame.y / stride) * sheet.width + frame.x / stride]).toBe(
        items[index][0],
      );
      expect(frame.x + frame.w).toBeLessThanOrEqual(width);
      expect(frame.y + frame.h).toBeLessThanOrEqual(height);
    }
  });

  it('rounds final exported dimensions to powers of two without scaling content', () => {
    expect(spriteSheetOutputSize(15, 17, true)).toEqual({ width: 16, height: 32 });
    expect(spriteSheetOutputSize(15, 17, false)).toEqual({ width: 15, height: 17 });
    expect(spriteSheetOutputSize(32, 64, true)).toEqual({ width: 32, height: 64 });
  });

  it('rejects negative spacing or padding', () => {
    expect(() => spriteSheetGrid(2, null, 4, 4, { spacing: -1 })).toThrow(
      'Sprite sheet spacing must be a non-negative integer.',
    );
    expect(() => spriteSheetGrid(2, null, 4, 4, { padding: -1 })).toThrow(
      'Sprite sheet padding must be a non-negative integer.',
    );
  });
});
