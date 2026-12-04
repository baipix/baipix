import { describe, expect, it } from 'vitest';
import { pack } from '../src/engine/color';
import { DITHER_PATTERNS, ditherSecond, type DitherPattern } from '../src/engine/dither';
import { Editor } from '../src/engine/editor';

const share = (p: DitherPattern) => {
  let n = 0;
  for (let y = -6; y < 6; y++) for (let x = -6; x < 6; x++) if (ditherSecond(p, x, y)) n++;
  return n / 144;
};

const tile = (pattern: DitherPattern, width: number, height: number, x0 = 0, y0 = 0) =>
  Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => (ditherSecond(pattern, x + x0, y + y0) ? 1 : 0)).join(''),
  );

describe('dithering patterns', () => {
  it('use the second color as often as their name says', () => {
    expect(share('checker')).toBe(1 / 2);
    expect(share('dots')).toBe(1 / 4);
    expect(share('dense')).toBe(3 / 4);
    expect(share('linesH')).toBe(1 / 2);
    expect(share('linesV')).toBe(1 / 2);
    expect(share('diagonal')).toBeCloseTo(1 / 3, 1);
    expect(share('hatching')).toBe(3 / 8);
    expect(share('bricks')).toBe(1 / 2);
    expect(DITHER_PATTERNS).toHaveLength(8);
  });

  it('fill with the chosen pattern', () => {
    const e = new Editor();
    const RED = pack(255, 0, 0);
    const BLUE = pack(0, 0, 255);
    e.setColor('primary', RED);
    e.setColor('secondary', BLUE);
    e.setOption('dither', true);
    e.setOption('ditherPattern', 'dots');
    e.setTool('bucket');
    e.beginStroke({ x: 0, y: 0 }, false, { shift: false });
    e.endStroke();
    const px = e.getState().doc.layers[0].pixels;
    const blue = [...px].filter((c) => c === BLUE).length;
    expect(blue).toBe(px.length / 4);
    expect(px[1 * 32 + 1]).toBe(BLUE);
    expect(px[0]).toBe(RED);
  });

  it('uses a 4 by 4 crosshatch tile anchored to the canvas grid', () => {
    const pattern = 'hatching' as DitherPattern;
    expect(DITHER_PATTERNS).toContain(pattern);
    expect(tile(pattern, 4, 4)).toEqual(['1000', '0101', '0010', '0101']);
    expect(tile(pattern, 4, 4, -4, -4)).toEqual(tile(pattern, 4, 4));
    expect(tile(pattern, 4, 4, 4, 4)).toEqual(tile(pattern, 4, 4));
  });

  it('uses a staggered 4 by 6 brick tile anchored to the canvas grid', () => {
    const pattern = 'bricks' as DitherPattern;
    expect(DITHER_PATTERNS).toContain(pattern);
    expect(tile(pattern, 4, 6)).toEqual(['1111', '1000', '1000', '1111', '0010', '0010']);
    expect(tile(pattern, 4, 6, -4, -6)).toEqual(tile(pattern, 4, 6));
    expect(tile(pattern, 4, 6, 4, 6)).toEqual(tile(pattern, 4, 6));
    expect(tile(pattern, 4, 3)).not.toEqual(tile(pattern, 4, 3, 0, 3));
  });

  it('repeats new patterns independently along both axes', () => {
    const patterns = [
      { pattern: 'hatching', periodX: 4, periodY: 4 },
      { pattern: 'bricks', periodX: 4, periodY: 6 },
    ] as const;

    for (const { pattern, periodX, periodY } of patterns) {
      for (let y = -8; y <= 8; y++) {
        for (let x = -8; x <= 8; x++) {
          const expected = ditherSecond(pattern, x, y);

          expect(ditherSecond(pattern, x + periodX, y)).toBe(expected);
          expect(ditherSecond(pattern, x - periodX, y)).toBe(expected);
          expect(ditherSecond(pattern, x, y + periodY)).toBe(expected);
          expect(ditherSecond(pattern, x, y - periodY)).toBe(expected);
        }
      }
    }
  });
});
