import { describe, expect, it } from 'vitest';
import { pack } from '../src/engine/color';
import { countUniqueTiles } from '../src/engine/export/tileset';
import { DEFAULT_GRID_SIZE, Editor } from '../src/engine/editor';

const RED = pack(255, 0, 0);
const BLUE = pack(0, 0, 255);

/** A 16×16 drawing of 8×8 tiles: a full-red cell, an empty cell, a one-red-pixel cell, and a
 * one-blue-pixel cell — four cells, three drawn kinds plus the empty kind, two of them a single pixel. */
function drawing() {
  const px = new Uint32Array(16 * 16);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) px[y * 16 + x] = RED; // cell (0, 0)
  px[16 + 8] = RED; // first pixel of cell (1, 0): x = 8, y = 1
  px[9 * 16 + 9] = BLUE; // middle of cell (1, 1)
  return px;
}

describe('counting unique tiles', () => {
  it('counts repeats once and the empty cells as one kind', () => {
    const c = countUniqueTiles(drawing(), 16, 16, {
      tileWidth: 8,
      tileHeight: 8,
      dropEmpty: true,
      dropRepeats: true,
    });
    // The full-red cell, the one-red-pixel cell, the one-blue-pixel cell, and the empty cell
    // (0, 1) as one kind: on hardware an empty tile still takes a slot in the 192.
    expect(c.unique).toBe(4);
    expect(c.cells).toBe(4);
    expect(c.empty).toBe(1);
  });

  it('counts every cell when nothing is left out', () => {
    const c = countUniqueTiles(drawing(), 16, 16, {
      tileWidth: 8,
      tileHeight: 8,
      dropEmpty: false,
      dropRepeats: false,
    });
    expect(c.unique).toBe(4);
    expect(c.cells).toBe(4);
  });

  it('counts an all-empty drawing as one tile', () => {
    const c = countUniqueTiles(new Uint32Array(16 * 16), 16, 16, {
      tileWidth: 8,
      tileHeight: 8,
      dropEmpty: true,
      dropRepeats: true,
    });
    // The one kind is the empty kind.
    expect(c.unique).toBe(1);
    expect(c.empty).toBe(4);
  });

  it('pads cells past the edges, like the tileset export', () => {
    // 9 pixels wide: two 8-wide cells, the second cut off after one column.
    const px = new Uint32Array(9 * 8).fill(RED);
    const c = countUniqueTiles(px, 9, 8, {
      tileWidth: 8,
      tileHeight: 8,
      dropEmpty: true,
      dropRepeats: true,
    });
    expect(c.cells).toBe(2);
    expect(c.unique).toBe(2); // full cell and its 1-column truncation are different tiles
  });
});

describe('the grid size the count uses', () => {
  it('defaults to 8, the Game Boy tile size', () => {
    expect(DEFAULT_GRID_SIZE).toBe(8);
    expect(new Editor().getState().view.gridSize).toBe(8);
  });

  it('changes with the pixel grid and survives preferences', () => {
    const e = new Editor();
    e.setView('gridSize', 16);
    expect(e.getState().view.gridSize).toBe(16);
    const e2 = new Editor();
    e2.setPreferences(e.getPreferences());
    expect(e2.getState().view.gridSize).toBe(16);
  });

  it('refuses a nonsense size from an old save', () => {
    const e = new Editor();
    e.setPreferences({ view: { gridSize: 0 } as never });
    expect(e.getState().view.gridSize).toBe(8);
    e.setPreferences({ view: { gridSize: 999 } as never });
    expect(e.getState().view.gridSize).toBe(64);
  });
});
