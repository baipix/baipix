import { describe, expect, it } from 'vitest';
import { pack } from '../src/engine/color';
import { Editor } from '../src/engine/editor';
import { skewBlock, skewShift, slopeName } from '../src/engine/skew';

const RED = pack(255, 0, 0);

/** A block's rows as text: # for a pixel, . for none. */
const rows = (b: { width: number; height: number; pixels: Uint32Array }) =>
  Array.from({ length: b.height }, (_, y) =>
    Array.from({ length: b.width }, (_, x) => (b.pixels[y * b.width + x] ? '#' : '.')).join(''),
  );

const line = (w: number) => ({ width: w, height: 1, pixels: new Uint32Array(w).fill(RED) });

describe('skew', () => {
  it('slides columns in whole pixels: a slope of ½ is a clean 2:1 line', () => {
    expect([0, 1, 2, 3, 4, 5].map((d) => skewShift(0.5, d))).toEqual([0, 0, 1, 1, 2, 2]);
    expect([0, 1, 2].map((d) => skewShift(-1, d))).toEqual([0, -1, -2]);
    const { block, offset } = skewBlock(line(6), 'y', 0.5, (i) => i);
    expect(offset).toBe(0);
    expect(rows(block)).toEqual(['##....', '..##..', '....##']);
  });

  it('going up, the block grows upward and says how far', () => {
    const { block, offset } = skewBlock(line(4), 'y', -0.5, (i) => i);
    expect(offset).toBe(-1);
    expect(rows(block)).toEqual(['..##', '##..']);
  });

  it('slides rows sideways on the x axis', () => {
    const column = { width: 1, height: 3, pixels: new Uint32Array(3).fill(RED) };
    const { block } = skewBlock(column, 'x', 1, (i) => 2 - i);
    expect(rows(block)).toEqual(['..#', '.#.', '#..']);
  });

  it('names slopes like pixel artists', () => {
    expect(slopeName('y', 0.5)).toBe('2:1');
    expect(slopeName('y', -1)).toBe('1:1');
    expect(slopeName('y', 2)).toBe('1:2');
    expect(slopeName('x', 2)).toBe('2:1');
  });

  it('skews the selection as one undo step, the left edge staying', () => {
    const e = new Editor();
    e.newFile(8, 8);
    const px = e.getState().doc.layers[0].pixels;
    for (let x = 0; x < 4; x++) px[2 * 8 + x] = RED;
    e.selectAll();
    e.skew('y', 0.5);
    const after = e.getState().doc.layers[0].pixels;
    const at = (x: number, y: number) => (after[y * 8 + x] ? 1 : 0);
    expect([at(0, 2), at(1, 2), at(2, 3), at(3, 3), at(2, 2)]).toEqual([1, 1, 1, 1, 0]);
    e.undo();
    expect(e.getState().doc.layers[0].pixels[2 * 8 + 3]).toBe(RED);
  });

  it('skews several layers as one, by where they are in the whole', () => {
    const e = new Editor();
    e.newFile(8, 8);
    const doc = e.getState().doc;
    doc.layers[0].pixels[0] = RED;
    e.addLayer();
    e.getState().doc.layers[1].pixels[4] = RED;
    e.selectLayer(0, 'single');
    e.selectLayer(1, 'range');
    expect(e.getState().selectedLayers).toHaveLength(2);
    e.skew('y', 0.5);
    const [a, b] = e.getState().doc.layers;
    expect(a.pixels[0]).toBe(RED);
    expect(b.pixels[2 * 8 + 4]).toBe(RED);
  });
});
