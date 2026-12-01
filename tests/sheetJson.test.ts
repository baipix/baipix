import { describe, expect, it } from 'vitest';
import { spriteSheetJson } from '../src/engine/export/layers';
import { parseSheetJson, sliceSheetFrames } from '../src/engine/import/sheetJson';

const A = 0xff0000ff;
const B = 0xffff0000;

describe('sprite sheet data files', () => {
  it('reads our own export back, with each frame’s duration', () => {
    const json = spriteSheetJson(
      'walk.png',
      ['0', '1', '2'],
      3,
      { width: 4, height: 4 },
      0,
      { width: 12, height: 4 },
      '0.9.0',
      [80, 280, 100],
    );
    const frames = parseSheetJson(json)!;
    expect(frames.map((f) => [f.x, f.w, f.duration])).toEqual([
      [0, 4, 80],
      [4, 4, 280],
      [8, 4, 100],
    ]);
  });

  it('reads the array form, and puts a trimmed frame back in its place', () => {
    const json = JSON.stringify({
      frames: [
        {
          frame: { x: 0, y: 0, w: 2, h: 2 },
          spriteSourceSize: { x: 1, y: 1, w: 2, h: 2 },
          sourceSize: { w: 4, h: 4 },
          duration: 60,
        },
        { frame: { x: 2, y: 0, w: 4, h: 4 }, sourceSize: { w: 4, h: 4 } },
      ],
    });
    const sheet = new Uint32Array(6 * 4);
    sheet[0] = A;
    sheet[2] = B;
    const r = sliceSheetFrames(sheet, 6, 4, parseSheetJson(json)!, 1, 100)!;
    expect([r.cellWidth, r.cellHeight]).toEqual([4, 4]);
    expect(r.frames[0].pixels[1 * 4 + 1]).toBe(A);
    expect(r.frames[0].duration).toBe(60);
    expect(r.frames[1].pixels[0]).toBe(B);
    expect(r.frames[1].duration).toBe(100);
  });

  it('divides by the scale of a sheet brought back to its real pixels', () => {
    const json = JSON.stringify({ frames: { a: { frame: { x: 8, y: 0, w: 8, h: 8 }, duration: 50 } } });
    const sheet = new Uint32Array(4 * 2);
    sheet[2] = A;
    const r = sliceSheetFrames(sheet, 4, 2, parseSheetJson(json)!, 4)!;
    expect([r.cellWidth, r.cellHeight]).toEqual([2, 2]);
    expect(r.frames[0].pixels[0]).toBe(A);
  });

  it('turns down what it can’t read', () => {
    expect(parseSheetJson('not json')).toBeNull();
    expect(parseSheetJson('{"frames":{}}')).toBeNull();
    expect(
      parseSheetJson(JSON.stringify({ frames: [{ frame: { x: 0, y: 0, w: 2, h: 2 }, rotated: true }] })),
    ).toBeNull();
    const outside = parseSheetJson(JSON.stringify({ frames: [{ frame: { x: 4, y: 0, w: 4, h: 4 } }] }))!;
    expect(sliceSheetFrames(new Uint32Array(16), 4, 4, outside)).toBeNull();
  });
});
