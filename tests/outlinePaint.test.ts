import { describe, expect, it } from 'vitest';
import { pack } from '../src/engine/color';
import { Editor } from '../src/engine/editor';

const DARK = pack(40, 40, 120);
const MID = pack(80, 80, 200);

describe('outline as you paint', () => {
  const setup = () => {
    const e = new Editor();
    e.newFile(9, 7);
    e.setPaletteColors([DARK, MID]);
    e.setTool('pencil');
    e.setOption('outlinePaint', true);
    e.setOption('size', 1);
    e.setColor('primary', MID);
    const px = (x: number, y: number) => e.getState().doc.layers[0].pixels[y * 9 + x];
    return { e, px };
  };

  it('lays the color, with a darker 1px outline on the sides, corners left open', () => {
    const { e, px } = setup();
    e.beginStroke({ x: 2, y: 3 }, false, { shift: false });
    e.moveStroke({ x: 6, y: 3 }, { shift: false });
    e.endStroke();
    expect([2, 3, 4, 5, 6].map((x) => px(x, 3))).toEqual([MID, MID, MID, MID, MID]);
    expect([px(1, 3), px(7, 3), px(4, 2), px(4, 4)]).toEqual([DARK, DARK, DARK, DARK]);
    expect(px(1, 2)).toBe(0);
  });

  it('covers its own outline where the stroke comes back over it', () => {
    const { e, px } = setup();
    e.beginStroke({ x: 2, y: 3 }, false, { shift: false });
    e.moveStroke({ x: 6, y: 3 }, { shift: false });
    e.moveStroke({ x: 6, y: 2 }, { shift: false });
    e.moveStroke({ x: 2, y: 2 }, { shift: false });
    e.endStroke();
    expect([px(4, 2), px(4, 3)]).toEqual([MID, MID]);
    expect([px(4, 1), px(4, 4)]).toEqual([DARK, DARK]);
  });

  it('with lasso fill, the outline goes around the filled shape', () => {
    const { e, px } = setup();
    e.setOption('lassoFill', true);
    e.beginStroke({ x: 2, y: 1 }, false, { shift: false });
    e.moveStroke({ x: 6, y: 1 }, { shift: false });
    e.moveStroke({ x: 6, y: 5 }, { shift: false });
    e.moveStroke({ x: 2, y: 5 }, { shift: false });
    e.moveStroke({ x: 2, y: 2 }, { shift: false });
    e.endStroke();
    expect([px(4, 3), px(3, 2), px(5, 4)]).toEqual([MID, MID, MID]);
    expect([px(1, 3), px(7, 3), px(4, 0), px(4, 6)]).toEqual([DARK, DARK, DARK, DARK]);
  });
});
