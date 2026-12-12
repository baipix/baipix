import { describe, expect, it } from 'vitest';

import { pack } from '../src/engine/color';
import { Editor } from '../src/engine/editor';

const pixels = (e: Editor) => e.getState().doc.layers[0].pixels;

function editorWithOriginalStampColors(): Editor {
  const e = new Editor();
  e.setOption('stampPaletteColors', false);

  return e;
}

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

// Per stamp, Math.random picks: the variant, the horizontal flip, the vertical flip, the X shift, the Y shift.
const smallBushNoFlipNoShift = [0.99, 0.99, 0.99, 0.5, 0.5];
const bushOutline = pack(27, 77, 51);

describe('Nature Stamp painting', () => {
  it('places stamps at regular preset-size intervals', () => {
    const e = editorWithOriginalStampColors();

    e.setColor('primary', pack(255, 0, 0));
    e.setTool('stamp');
    e.setOption('natureStamp', 'bushes');

    withRandom([...smallBushNoFlipNoShift, ...smallBushNoFlipNoShift], () => {
      e.beginStroke({ x: 10, y: 10 }, false, { shift: false });
      e.moveStroke({ x: 27, y: 10 }, { shift: false });
      e.endStroke();
    });

    const px = pixels(e);

    // The top outline of the first and second small bushes, 12 pixels apart.
    expect(px[7 * 32 + 9]).toBe(bushOutline);
    expect(px[7 * 32 + 21]).toBe(bushOutline);

    // Nothing between them on that row.
    expect(px[7 * 32 + 16]).toBe(0);
  });

  it('randomly selects a variant and flips it horizontally', () => {
    const e = editorWithOriginalStampColors();
    const red = pack(255, 0, 0);

    e.setColor('primary', red);
    e.setTool('stamp');
    e.setOption('natureStamp', 'bushes');

    withRandom([0, 0, 0.99, 0.5, 0.5], () => {
      e.beginStroke({ x: 10, y: 10 }, false, { shift: false });
      e.endStroke();
    });

    const px = pixels(e);

    // The big bush's top row is "...oo.oo....", mirrored to "....oo.oo...".
    expect(px[6 * 32 + 13]).toBe(bushOutline);
    expect(px[6 * 32 + 8]).toBe(0);
    expect(px).not.toContain(red);
  });

  it('shifts each stamp by up to the preset jitter', () => {
    const e = editorWithOriginalStampColors();

    e.setTool('stamp');
    e.setOption('natureStamp', 'bushes');

    withRandom([0.99, 0.99, 0.99, 0.99, 0.99], () => {
      e.beginStroke({ x: 10, y: 10 }, false, { shift: false });
      e.endStroke();
    });

    const px = pixels(e);

    // Shifted 2 pixels right and down from where it would be without jitter.
    expect(px[9 * 32 + 11]).toBe(bushOutline);
    expect(px[7 * 32 + 9]).toBe(0);
  });

  it('leaves the Pencil and the Lasso fill painting with their normal tip', () => {
    withRandom(Array(10).fill(0.99), () => {
      const e = new Editor();
      const red = pack(255, 0, 0);

      e.setColor('primary', red);
      e.setOption('natureStamp', 'bushes');
      e.setTool('lassoFill');

      e.beginStroke({ x: 10, y: 10 }, false, { shift: false });
      e.endStroke();

      expect(pixels(e)[10 * 32 + 10]).toBe(red);
      expect(pixels(e)).not.toContain(bushOutline);
    });
  });

  it('uses density to control stamp spacing', () => {
    const paintedWithDensity = (density: number) => {
      const e = editorWithOriginalStampColors();

      e.setTool('stamp');
      e.setOption('natureStamp', 'bushes');
      e.setOption('natureStampDensity', density);

      withRandom([], () => {
        e.beginStroke({ x: 4, y: 12 }, false, { shift: false });
        e.moveStroke({ x: 27, y: 12 }, { shift: false });
        e.endStroke();
      });

      return [...pixels(e)].filter((color) => color === bushOutline).length;
    };

    expect(paintedWithDensity(50)).toBeLessThan(paintedWithDensity(100));
  });

  it('places one stamp on a click', () => {
    const e = editorWithOriginalStampColors();

    e.setTool('stamp');
    e.setOption('natureStamp', 'bushes');

    withRandom(smallBushNoFlipNoShift, () => {
      e.beginStroke({ x: 10, y: 10 }, false, { shift: false });
      e.endStroke();
    });

    expect([...pixels(e)].filter((color) => color === bushOutline).length).toBeGreaterThan(0);
    expect(pixels(e)[7 * 32 + 21]).toBe(0);
  });

  it('keeps its stamp when a custom brush is made from a selection', () => {
    const e = new Editor();

    e.setTool('stamp');
    e.setOption('natureStamp', 'grassTufts');

    withRandom(Array(5).fill(0.99), () => {
      e.beginStroke({ x: 10, y: 10 }, false, { shift: false });
      e.endStroke();
    });

    e.setTool('select');

    e.beginStroke({ x: 5, y: 5 }, false, { shift: false });
    e.moveStroke({ x: 15, y: 15 }, { shift: false });
    e.endStroke();

    expect(e.brushFromSelection()).toBe(true);
    expect(e.getState().tool).toBe('pencil');
    expect(e.getState().options.natureStamp).toBe('grassTufts');
    expect(e.getState().options.customBrush).not.toBeNull();
  });
});
