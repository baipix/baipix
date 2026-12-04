import { describe, expect, it } from 'vitest';

import { pack } from '../src/engine/color';
import { Editor } from '../src/engine/editor';

const pixels = (e: Editor) => e.getState().doc.layers[0].pixels;

function withRandom(values: number[], run: () => void): void {
  const original = Math.random;
  let index = 0;

  Math.random = () => values[index++] ?? 0.99;

  try {
    run();
  } finally {
    Math.random = original;
  }
}

describe('Nature Stamp painting', () => {
  it('places stamps at regular preset-size intervals', () => {
    const e = new Editor();
    const green = pack(80, 160, 65);

    e.setColor('primary', pack(255, 0, 0));
    e.setOption('natureStamp', 'grass');

    withRandom(Array(6).fill(0.99), () => {
      e.beginStroke({ x: 10, y: 10 }, false, { shift: false });
      e.moveStroke({ x: 23, y: 10 }, { shift: false });
      e.endStroke();
    });

    const px = pixels(e);

    // First and second stamps, with a spacing of 7 pixels.
    expect(px[8 * 32 + 9]).toBe(green);
    expect(px[8 * 32 + 16]).toBe(green);

    // The third stamp would begin at x = 24, outside this stroke.
    expect(px[8 * 32 + 23]).toBe(0);
  });

  it('randomly selects a variant and flips it horizontally', () => {
    const e = new Editor();
    const darkStone = pack(85, 100, 110);
    const red = pack(255, 0, 0);

    e.setColor('primary', red);
    e.setOption('natureStamp', 'stones');

    withRandom([0.99, 0, 0.99], () => {
      e.beginStroke({ x: 10, y: 10 }, false, { shift: false });
      e.endStroke();
    });

    const px = pixels(e);

    expect(px[10 * 32 + 7]).toBe(darkStone);
    expect(px[10 * 32 + 14]).toBe(0);
    expect(px).not.toContain(red);
  });

  it('does not use Nature Stamps with Lasso fill', () => {
    withRandom(Array(6).fill(0.99), () => {
      const e = new Editor();
      const red = pack(255, 0, 0);
      const green = pack(80, 160, 65);

      e.setColor('primary', red);
      e.setTool('lassoFill');
      e.setOption('natureStamp', 'grass');

      e.beginStroke({ x: 10, y: 10 }, false, { shift: false });
      e.endStroke();

      expect(pixels(e)[10 * 32 + 10]).toBe(red);
      expect(pixels(e)).not.toContain(green);
    });
  });

  it('uses density to control stamp spacing', () => {
    const paintedWithDensity = (density: number) => {
      const e = new Editor();
      const green = pack(80, 160, 65);

      e.setOption('natureStamp', 'grass');
      e.setOption('natureStampDensity', density);

      withRandom([0.99], () => {
        e.beginStroke({ x: 4, y: 12 }, false, { shift: false });
        e.moveStroke({ x: 27, y: 12 }, { shift: false });
        e.endStroke();
      });

      return [...pixels(e)].filter((color) => color === green).length;
    };

    expect(paintedWithDensity(50)).toBeLessThan(paintedWithDensity(100));
  });

  it('switches to Custom Brush when creating one from a selection', () => {
    const e = new Editor();

    e.setOption('natureStamp', 'grass');

    withRandom([0.99, 0.99, 0.99], () => {
      e.beginStroke({ x: 10, y: 10 }, false, { shift: false });
      e.endStroke();
    });

    e.setTool('select');

    e.beginStroke({ x: 5, y: 5 }, false, { shift: false });
    e.moveStroke({ x: 15, y: 15 }, { shift: false });
    e.endStroke();

    expect(e.brushFromSelection()).toBe(true);
    expect(e.getState().options.natureStamp).toBeNull();
    expect(e.getState().options.customBrush).not.toBeNull();
  });
});
