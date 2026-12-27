import { describe, expect, it } from 'vitest';
import { pack } from '../src/engine/color';
import { createDocument } from '../src/engine/document';
import { DEFAULT_TILE_OPACITY, Editor } from '../src/engine/editor';
import { celOf } from '../src/engine/frames';
import { outlinePixels } from '../src/engine/outline';
import { documentFromJson, documentToJson } from '../src/storage/fileFormat';

const RED = pack(255, 0, 0);
const BLUE = pack(0, 0, 255);

const drag = (e: Editor, pts: [number, number][], secondary = false) => {
  e.beginStroke({ x: pts[0][0], y: pts[0][1] }, secondary, { shift: false });
  for (const [x, y] of pts.slice(1)) e.moveStroke({ x, y }, { shift: false });
  e.endStroke();
};
const layer = (e: Editor) => e.getState().doc.layers[e.getState().doc.activeLayer].pixels;
const painted = (e: Editor) => [...layer(e)].filter(Boolean).length;

const DITHER_CASES = [
  {
    pattern: 'hatching',
    rows: ['1000', '0101', '0010', '0101'],
  },
  {
    pattern: 'bricks',
    rows: ['1111', '1000', '1000', '1111', '0010', '0010'],
  },
] as const;

type DitherTestPattern = (typeof DITHER_CASES)[number]['pattern'];

const configureDither = (e: Editor, pattern: DitherTestPattern) => {
  e.setColor('primary', RED);
  e.setColor('secondary', BLUE);
  e.setOption('dither', true);
  e.setOption('ditherPattern', pattern);
};

const createDitherEditor = (pattern: DitherTestPattern) => {
  const e = new Editor();
  configureDither(e, pattern);
  return e;
};

const expectDitherTile = (e: Editor, rows: readonly string[], x0 = 0, y0 = 0) => {
  const width = e.getState().doc.width;
  const pixels = layer(e);

  for (let y = 0; y < rows.length; y++) {
    for (let x = 0; x < rows[y].length; x++) {
      expect(pixels[(y0 + y) * width + x0 + x]).toBe(rows[y][x] === '1' ? BLUE : RED);
    }
  }
};

describe('Editor', () => {
  it('does not bump pixelRevision when selecting a tool', () => {
    const e = new Editor();
    const revision = e.getState().pixelRevision;

    e.setTool('eraser');

    expect(e.getState().pixelRevision).toBe(revision);
  });

  it('draws with the pencil and undoes/redoes', () => {
    const e = new Editor();
    e.setColor('primary', RED);
    drag(e, [
      [0, 0],
      [3, 0],
    ]);
    expect(painted(e)).toBe(4);
    e.undo();
    expect(painted(e)).toBe(0);
    e.redo();
    expect(painted(e)).toBe(4);
  });

  it('uses stylus pressure to vary the freehand brush size', () => {
    const e = new Editor();
    e.setColor('primary', RED);
    e.setOption('size', 5);
    e.setOption('pressureEnabled', true);
    e.beginStroke({ x: 10, y: 10 }, false, { shift: false }, undefined, { value: 0.5, active: true });
    e.endStroke();

    expect(painted(e)).toBe(9);
  });

  it('with dithering, uses pressure to fill the pattern in, at the full brush size', () => {
    const dab = (value: number) => {
      const e = new Editor();
      e.setColor('primary', RED);
      e.setOption('size', 8);
      e.setOption('dither', true);
      e.setOption('pressureEnabled', true);
      e.beginStroke({ x: 10, y: 10 }, false, { shift: false }, undefined, { value, active: true });
      e.endStroke();
      return e;
    };
    // 8 × 8 pixels: a light touch lays 1 in 4, half a press 10 in 16, a full press all of them.
    expect(painted(dab(0))).toBe(16);
    expect(painted(dab(0.5))).toBe(40);
    expect(painted(dab(1))).toBe(64);
    // The light touch is an even grid, and nothing else is painted, not even the second color.
    const light = dab(0);
    const w = light.getState().doc.width;
    const at = [...layer(light)].flatMap((c, i) => (c ? [[i % w, Math.floor(i / w)]] : []));
    expect(at.every(([x, y]) => x % 2 === 0 && y % 2 === 0)).toBe(true);
  });

  it('with dithering, adds to what a lighter press laid, never takes it away', () => {
    const e = new Editor();
    e.setColor('primary', RED);
    e.setOption('size', 8);
    e.setOption('dither', true);
    e.setOption('pressureEnabled', true);
    e.beginStroke({ x: 10, y: 10 }, false, { shift: false }, undefined, { value: 1, active: true });
    const full = [...layer(e)];
    e.setStrokePressure(0, true);
    e.moveStroke({ x: 11, y: 10 }, { shift: false });
    e.endStroke();
    expect(full.filter(Boolean).length).toBe(64);
    expect(full.every((c, i) => !c || layer(e)[i] === c)).toBe(true);
  });

  it('keeps the selected brush size when pressure is disabled', () => {
    const e = new Editor();
    e.setColor('primary', RED);
    e.setOption('size', 5);
    e.beginStroke({ x: 10, y: 10 }, false, { shift: false }, undefined, { value: 0.5, active: true });
    e.endStroke();

    expect(painted(e)).toBe(25);
  });

  it('removes doubled corners in pixel-perfect mode', () => {
    const e = new Editor();
    drag(e, [
      [0, 0],
      [1, 0],
      [1, 1],
      [2, 1],
      [2, 2],
    ]);
    expect(painted(e)).toBe(3);
    e.setOption('pixelPerfect', false);
    drag(e, [
      [5, 0],
      [6, 0],
      [6, 1],
    ]);
    expect(painted(e)).toBe(6);
  });

  it('draws symmetrically', () => {
    const e = new Editor();
    e.setView('mirrorX', true);
    drag(e, [[0, 0]]);
    const px = layer(e);
    expect(px[0]).not.toBe(0);
    expect(px[31]).not.toBe(0);
  });

  it('fills a closed area with the bucket', () => {
    const e = new Editor();
    e.setTool('rect');
    drag(e, [
      [0, 0],
      [4, 4],
    ]);
    e.setTool('bucket');
    e.setColor('primary', RED);
    drag(e, [[2, 2]]);
    expect(layer(e)[2 * 32 + 2]).toBe(RED);
    expect(layer(e)[10 * 32 + 10]).toBe(0);
  });

  it('keeps no undo step for a stroke that changes nothing', () => {
    const e = new Editor();
    e.setTool('eraser');
    drag(e, [[3, 3]]);
    expect(e.getState().canUndo).toBe(false);
  });

  it('refuses to draw on a hidden layer', () => {
    const e = new Editor();
    const notices: string[] = [];
    e.onNotice((n) => notices.push(n.type));
    e.setLayerVisible(0, false);
    expect(e.beginStroke({ x: 1, y: 1 }, false, { shift: false })).toBe(false);
    expect(notices).toContain('layerHidden');
  });

  it('moves the layer under the pointer with the Move tool', () => {
    const e = new Editor();
    e.setColor('primary', RED);
    drag(e, [[1, 1]]); // layer 1
    e.addLayer();
    drag(e, [[5, 5]]); // layer 2, now active
    const move = (from: [number, number], to: [number, number], keepLayer = false) => {
      e.beginStroke({ x: from[0], y: from[1] }, false, { shift: false, keepLayer });
      e.moveStroke({ x: to[0], y: to[1] }, { shift: false });
      e.endStroke();
    };
    e.setTool('move');
    move([1, 1], [2, 1]);
    expect(e.getState().doc.activeLayer).toBe(0);
    expect(layer(e)[1 * 32 + 2]).toBe(RED);
    // Beside every layer: nothing moves, the frame goes away, the layer stays active.
    move([10, 10], [10, 11]);
    expect(e.getState().layerFramed).toBe(false);
    expect(e.getState().doc.activeLayer).toBe(0);
    expect(layer(e)[1 * 32 + 2]).toBe(RED);
    // Escape does the same, and leaves a multiple selection for the active layer alone.
    move([5, 5], [5, 5]);
    expect(e.getState().layerFramed).toBe(true);
    e.selectLayer(0, 'toggle');
    expect(e.getState().selectedLayers).toHaveLength(2);
    expect(e.deselectLayers()).toBe(true);
    expect(e.getState().layerFramed).toBe(false);
    expect(e.getState().selectedLayers).toEqual([e.getState().doc.layers[0].id]);
    expect(e.deselectLayers()).toBe(false);
    e.setActiveLayer(0);
    // Cmd/Ctrl: the active layer moves (and is framed again), even over another layer's pixel.
    move([5, 5], [5, 6], true);
    expect(e.getState().layerFramed).toBe(true);
    expect(e.getState().doc.activeLayer).toBe(0);
    expect(layer(e)[2 * 32 + 2]).toBe(RED);
    expect(e.getState().doc.layers[1].pixels[5 * 32 + 5]).toBe(RED);
    // A hole inside the active layer's frame still moves it.
    e.setTool('pencil');
    drag(e, [[7, 7]]);
    e.setTool('move');
    move([4, 4], [4, 5]);
    expect(layer(e)[3 * 32 + 2]).toBe(RED);
    // Locked layers are skipped.
    e.setActiveLayer(1);
    e.setLayerLocked(1, true);
    expect(e.layerAt({ x: 5, y: 5 })).toBe(-1);
  });

  it('leaves the reference image out of undo', () => {
    const e = new Editor();
    const ref = { src: 'data:image/png;base64,', width: 2, height: 1, x: 0, y: 0, w: 32, h: 16 };
    e.setReference({ ...ref, opacity: 0.5, visible: true });
    drag(e, [[1, 1]]);
    e.updateReference({ x: 4, opacity: 2, rotation: 45 });
    expect(e.getState().doc.reference?.opacity).toBe(1);
    expect(e.getState().doc.reference?.rotation).toBe(45);
    e.undo();
    expect(painted(e)).toBe(0);
    expect(e.getState().doc.reference?.x).toBe(4);
    expect(e.getState().doc.reference?.rotation).toBe(45);
    e.resize(34, 32);
    expect(e.getState().doc.reference?.x).toBe(5);
    e.setReference(null);
    expect(e.getState().doc.reference).toBeUndefined();
  });

  it('selects the reference like a layer', () => {
    const e = new Editor();
    const ref = { src: 'data:image/png;base64,', width: 1, height: 1, x: 0, y: 0, w: 8, h: 8 };
    e.setReference({ ...ref, opacity: 1, visible: true });
    // A new reference is selected, with the Move tool, to place it.
    expect(e.getState().referenceSelected).toBe(true);
    expect(e.getState().tool).toBe('move');
    e.nudge(2, 1);
    expect(e.getState().doc.reference).toMatchObject({ x: 2, y: 1 });
    e.setActiveLayer(0);
    expect(e.getState().referenceSelected).toBe(false);
    e.selectReference();
    e.setTool('pencil');
    e.setColor('primary', RED);
    drag(e, [[1, 1]]);
    // Drawing goes back to the active layer.
    expect(e.getState().referenceSelected).toBe(false);
    expect(painted(e)).toBe(1);
  });

  it('keeps the pixels a layer move pushes off the canvas', () => {
    const e = new Editor();
    e.setColor('primary', RED);
    drag(e, [[30, 5]]);
    e.setTool('move');
    const move = (dx: number) => {
      e.beginStroke({ x: 30, y: 5 }, false, { shift: false, keepLayer: true });
      e.moveStroke({ x: 30 + dx, y: 5 }, { shift: false });
      e.endStroke();
    };
    move(5); // off the right edge
    expect(painted(e)).toBe(0);
    move(-5); // and back
    expect(layer(e)[5 * 32 + 30]).toBe(RED);
    // A smaller canvas keeps what it cuts off, a bigger one brings it back.
    e.resize(16, 32);
    expect(painted(e)).toBe(0);
    e.resize(32, 32);
    expect(layer(e)[5 * 32 + 30]).toBe(RED);
    // Flipping the layer flips what's outside too: x 35 becomes -4, then 1 once moved back in.
    move(5);
    e.flip(true);
    move(5);
    expect(layer(e)[5 * 32 + 1]).toBe(RED);
  });

  it('remembers the tile opacity, and gives older saves the default', () => {
    const e = new Editor();
    e.setView('tileOpacity', 1);
    const saved = e.getPreferences();
    const f = new Editor();
    f.setPreferences(saved);
    expect(f.getState().view.tileOpacity).toBe(1);
    const older = new Editor();
    older.setPreferences({ view: { grid: true, tile: true, mirrorX: false, mirrorY: false } as never });
    expect(older.getState().view.tileOpacity).toBe(DEFAULT_TILE_OPACITY);
  });

  it('remembers the stamp palette colors option', () => {
    const e = new Editor();
    expect(e.getState().options.stampPaletteColors).toBe(true);

    e.setOption('stampPaletteColors', false);

    const restored = new Editor();
    restored.setPreferences(e.getPreferences());

    expect(restored.getState().options.stampPaletteColors).toBe(false);
  });

  it('sprays random pixels inside its circle', () => {
    const e = new Editor();
    e.setColor('primary', RED);
    e.setTool('spray');
    e.setOption('spraySize', 8);
    e.setOption('sprayDensity', 100);
    e.beginStroke({ x: 16, y: 16 }, false, { shift: false });
    for (let k = 0; k < 20; k++) e.moveStroke({ x: 16, y: 16 }, { shift: false }); // holding still
    e.endStroke();
    const px = layer(e);
    let n = 0;
    for (let i = 0; i < px.length; i++) {
      if (!px[i]) continue;
      n++;
      const x = i % 32;
      const y = Math.floor(i / 32);
      expect(Math.hypot(x - 16, y - 16)).toBeLessThanOrEqual(4.5);
    }
    expect(n).toBeGreaterThan(5);
    e.undo();
    expect(painted(e)).toBe(0);
  });

  it('uses stylus pressure to reduce spray density', () => {
    const e = new Editor();
    e.setColor('primary', RED);
    e.setTool('spray');
    e.setOption('spraySize', 8);
    e.setOption('sprayDensity', 100);
    e.setOption('pressureEnabled', true);

    const originalRandom = Math.random;
    let randomCalls = 0;
    Math.random = () => {
      randomCalls++;
      return 0.5;
    };

    try {
      e.beginStroke({ x: 16, y: 16 }, false, { shift: false }, undefined, { value: 0, active: true });
      e.endStroke();
    } finally {
      Math.random = originalRandom;
    }

    expect(randomCalls).toBe(2);
  });

  it('jumbles the pixels under the brush without adding colors', () => {
    const e = new Editor();
    const BLUE = pack(0, 0, 255);
    e.setTool('pencil');
    e.setOption('size', 8);
    e.setColor('primary', RED);
    drag(e, [[12, 12]]);
    e.setColor('primary', BLUE);
    drag(e, [[18, 12]]);
    const original = [...layer(e)];
    e.setTool('jumble');
    e.setOption('jumbleSize', 12);
    e.beginStroke({ x: 15, y: 12 }, false, { shift: false });
    for (let k = 0; k < 30; k++) e.moveStroke({ x: 15, y: 12 }, { shift: false });
    e.endStroke();
    // Same colors in the same amounts, some of them in other places.
    expect([...layer(e)].sort()).toEqual([...original].sort());
    expect([...layer(e)].filter((c, i) => c !== original[i]).length).toBeGreaterThan(0);
  });

  it('blends semi-transparent colors with the option', () => {
    const e = new Editor();
    const HALF_BLUE = pack(0, 0, 255, 128);
    e.setColor('primary', RED);
    drag(e, [[1, 1]]);
    e.setColor('primary', HALF_BLUE);
    drag(e, [[1, 1]]);
    expect(layer(e)[32 + 1]).toBe(HALF_BLUE); // replaced
    e.undo();
    e.setOption('blend', true);
    // Twice over the same pixel in one stroke: it mixes once, from the pixel before the stroke.
    drag(e, [
      [1, 1],
      [2, 1],
      [1, 1],
    ]);
    const mixed = layer(e)[32 + 1];
    expect(mixed >>> 24).toBe(255);
    expect(mixed & 0xff).toBeGreaterThan(100); // still part red
    expect((mixed >> 16) & 0xff).toBeGreaterThan(100); // and part blue
  });

  it('stabilizes freehand strokes on a string', () => {
    const e = new Editor();
    e.setColor('primary', RED);
    e.setOption('stabilizer', 4);
    // Wobbles shorter than the string never reach the drawing: the starting pixel is painted, and on
    // release the stroke goes on to the pointer, one pixel away.
    drag(e, [
      [10, 10],
      [12, 11],
      [9, 12],
      [11, 9],
    ]);
    expect(painted(e)).toBe(2);
    e.undo();
    // A long stroke follows one string length behind the pointer, and reaches it on release.
    drag(e, [
      [2, 20],
      [20, 20],
    ]);
    expect(layer(e)[20 * 32 + 16]).toBe(RED);
    expect(layer(e)[20 * 32 + 20]).toBe(RED);
    // Off, the stroke goes all the way.
    e.undo();
    e.setOption('stabilizer', 0);
    drag(e, [
      [2, 20],
      [20, 20],
    ]);
    expect(layer(e)[20 * 32 + 20]).toBe(RED);
  });

  it('fills the shape a stroke draws with lasso fill', () => {
    const e = new Editor();
    e.setColor('primary', RED);
    const square: [number, number][] = [
      [4, 4],
      [12, 4],
      [12, 12],
      [4, 12],
      [4, 5],
    ];
    drag(e, square);
    const outline = painted(e);
    expect(layer(e)[8 * 32 + 8]).toBe(0);
    e.undo();
    e.setOption('lassoFill', true);
    drag(e, square);
    expect(layer(e)[8 * 32 + 8]).toBe(RED);
    expect(painted(e)).toBe(81); // the 9×9 square, outline included
    expect(painted(e)).toBeGreaterThan(outline);
    expect(layer(e)[2 * 32 + 2]).toBe(0);
    // One undo step for the stroke and its fill.
    e.undo();
    expect(painted(e)).toBe(0);
  });

  it('has a Lasso fill tool that always fills', () => {
    const e = new Editor();
    e.setColor('primary', RED);
    e.setTool('lassoFill');
    drag(e, [
      [4, 4],
      [12, 4],
      [12, 12],
      [4, 12],
      [4, 5],
    ]);
    expect(e.getState().options.lassoFill).toBe(false);
    expect(painted(e)).toBe(81);
  });

  it.each(DITHER_CASES)('paints the $pattern pattern with Pencil', ({ pattern, rows }) => {
    const e = createDitherEditor(pattern);

    e.setOption('size', 4);
    drag(e, [[1, 1]]);

    expectDitherTile(e, rows.slice(0, 4));
  });

  it.each(DITHER_CASES)('fills with the $pattern pattern using Bucket', ({ pattern, rows }) => {
    const e = createDitherEditor(pattern);

    e.setTool('bucket');
    drag(e, [[0, 0]]);

    expectDitherTile(e, rows);
  });

  it.each(DITHER_CASES)('fills a Lasso shape with the $pattern pattern', ({ pattern, rows }) => {
    const e = createDitherEditor(pattern);

    e.setTool('lassoFill');
    drag(e, [
      [4, 4],
      [20, 4],
      [20, 20],
      [4, 20],
      [4, 5],
    ]);

    // Both patterns start a new cycle at coordinates (8, 12).
    expectDitherTile(e, rows, 8, 12);
  });

  it.each(DITHER_CASES)('uses the $pattern pattern with a custom brush stencil', ({ pattern, rows }) => {
    const e = new Editor();

    // Create a solid 4×4 brush from the selection.
    e.setColor('primary', RED);
    e.setOption('size', 4);
    drag(e, [[1, 1]]);

    e.setTool('select');
    drag(e, [
      [0, 0],
      [3, 3],
    ]);

    expect(e.brushFromSelection()).toBe(true);
    e.deselect();

    // We use the brush as a stencil.
    configureDither(e, pattern);
    e.setOption('brushOwnColors', false);

    drag(e, [[9, 13]]);

    expectDitherTile(e, rows.slice(0, 4), 8, 12);
  });

  it.each(DITHER_CASES)(
    'preserves the source color when mirroring the $pattern pattern',
    ({ pattern, rows }) => {
      const e = createDitherEditor(pattern);

      e.setMirrorAxis('x', 16);
      e.setView('mirrorX', true);

      drag(e, [[3, 1]]);

      const sourceColor = rows[1][3] === '1' ? BLUE : RED;

      // The mirrored pixel's x-coordinate is 28.
      // It has a different pattern phase, but its color must come from the source.
      const mirroredCoordinateColor = rows[1][0] === '1' ? BLUE : RED;

      expect(mirroredCoordinateColor).not.toBe(sourceColor);
      expect(layer(e)[1 * 32 + 3]).toBe(sourceColor);
      expect(layer(e)[1 * 32 + 28]).toBe(sourceColor);
    },
  );

  it.each(DITHER_CASES)(
    'keeps Bayer pressure dithering with the $pattern pattern selected',
    ({ pattern }) => {
      const e = createDitherEditor(pattern);

      e.setOption('size', 4);
      e.setOption('pressureEnabled', true);

      e.beginStroke({ x: 1, y: 1 }, false, { shift: false }, undefined, { value: 0, active: true });
      e.endStroke();

      const pixels = layer(e);

      // Minimum pressure paints 4 out of 16 pixels using a Bayer matrix.
      expect(pixels.filter((c) => c === RED)).toHaveLength(4);
      // The secondary color is not used in pressure dithering.
      expect(pixels).not.toContain(BLUE);
    },
  );

  it.each(DITHER_CASES)('wraps a $pattern stroke in tile preview', ({ pattern }) => {
    const e = new Editor();
    e.newFile(5, 4);
    configureDither(e, pattern);

    e.setOption('size', 1);
    e.setView('tile', true);

    // Draw beyond the right edge of the canvas.
    drag(e, [
      [4, 1],
      [6, 1],
    ]);

    const pixels = layer(e);

    // Pixels are written at x=4, x=0, and x=1.
    expect(pixels[1 * 5 + 4]).not.toBe(0);
    expect(pixels[1 * 5]).not.toBe(0);
    expect(pixels[1 * 5 + 1]).not.toBe(0);

    expect(pixels[1 * 5 + 2]).toBe(0);
    expect(painted(e)).toBe(3);
  });

  it('resizes the active layer or the selection by its handles', () => {
    const e = new Editor();
    e.setColor('primary', RED);
    drag(e, [
      [2, 2],
      [3, 2],
    ]); // a 2×1 line
    const from = e.beginScale();
    expect(from).toEqual({ x: 2, y: 2, w: 2, h: 1 });
    e.previewScale({ x: 2, y: 2, w: 4, h: 2 }); // ×2
    e.endScale();
    expect(painted(e)).toBe(8);
    expect(layer(e)[3 * 32 + 5]).toBe(RED);
    // Past the canvas edge, the pixels are kept, like a move.
    e.beginScale();
    e.previewScale({ x: 2, y: 2, w: 40, h: 2 });
    e.endScale();
    e.beginScale();
    e.previewScale({ x: 2, y: 2, w: 4, h: 2 });
    e.endScale();
    expect(painted(e)).toBe(8);
    // Each resize is one undo step.
    e.undo();
    e.undo();
    e.undo();
    expect(painted(e)).toBe(2);
    // With a selection, only its content is resized.
    e.setTool('select');
    drag(e, [
      [2, 2],
      [2, 3],
    ]); // the red pixel at (2, 2) and the empty one under it
    expect(e.beginScale()).toEqual({ x: 2, y: 2, w: 1, h: 2 });
    e.previewScale({ x: 2, y: 2, w: 3, h: 3 });
    e.endScale();
    expect(layer(e)[2 * 32 + 4]).toBe(RED); // the red pixel, 3 wide now
    expect(layer(e)[4 * 32 + 2]).toBe(0); // the empty one, at the bottom
    expect(layer(e)[2 * 32 + 5]).toBe(0);
    expect(e.getState().selection).toEqual({ x: 2, y: 2, w: 3, h: 3 });
    // Cancelling gives everything back, without an undo step.
    e.beginScale();
    e.previewScale({ x: 0, y: 0, w: 9, h: 9 });
    e.cancelScale();
    expect(layer(e)[2 * 32 + 4]).toBe(RED);
    expect(layer(e)[0]).toBe(0);
    expect(e.getState().selection).toEqual({ x: 2, y: 2, w: 3, h: 3 });
  });

  it('liquifies: pushes, expands and shrinks without new colors', () => {
    const e = new Editor();
    e.setColor('primary', RED);
    e.setTool('pencil');
    e.setOption('size', 4);
    drag(e, [[16, 16]]); // a 4×4 block, 14..17
    const count = () => painted(e);
    const onlyRed = () => [...layer(e)].every((c) => c === 0 || c === RED);
    e.setTool('liquify');
    e.setOption('liquifySize', 16);
    e.setOption('liquifyStrength', 100);
    // Push to the right: the block's content moves right.
    drag(e, [
      [15, 16],
      [22, 16],
    ]);
    expect(layer(e)[16 * 32 + 19]).toBe(RED);
    expect(onlyRed()).toBe(true);
    e.undo();
    expect(count()).toBe(16);
    // Expand makes it bigger, Shrink smaller, holding still at its center.
    const hold = (mode: 'expand' | 'shrink') => {
      e.setOption('liquifyMode', mode);
      e.beginStroke({ x: 15, y: 15 }, false, { shift: false });
      for (let k = 0; k < 6; k++) e.moveStroke({ x: 15, y: 15 }, { shift: false });
      e.endStroke();
    };
    hold('expand');
    expect(count()).toBeGreaterThan(16);
    expect(onlyRed()).toBe(true);
    e.undo();
    hold('shrink');
    expect(count()).toBeLessThan(16);
    expect(onlyRed()).toBe(true);
  });

  it('wraps strokes around the edges in tile preview', () => {
    const e = new Editor();
    e.setColor('primary', RED);
    const stroke = () =>
      drag(e, [
        [29, 5],
        [34, 5],
      ]);
    stroke();
    expect(painted(e)).toBe(3); // 29, 30, 31: stops at the edge
    e.undo();
    e.setView('tile', true);
    stroke();
    // Past the right edge it goes on from the left: 29, 30, 31, then 0, 1, 2.
    expect(painted(e)).toBe(6);
    expect(layer(e)[5 * 32 + 2]).toBe(RED);
    expect(layer(e)[5 * 32 + 3]).toBe(0);
  });

  it('paints with a custom brush made from a selection', () => {
    const e = new Editor();
    const BLUE = pack(0, 0, 255);
    e.setColor('primary', RED);
    drag(e, [[2, 2]]);
    e.setColor('primary', BLUE);
    drag(e, [[3, 2]]); // a red-blue pair at (2, 2)
    e.setTool('select');
    drag(e, [
      [0, 0],
      [6, 6],
    ]);
    expect(e.brushFromSelection()).toBe(true);
    // Trimmed to what's drawn: 2×1. The Pencil now paints with it.
    expect(e.getState().brushes[0]).toMatchObject({ width: 2, height: 1 });
    expect(e.getState().tool).toBe('pencil');
    e.deselect();
    drag(e, [[20, 20]]);
    expect(layer(e)[20 * 32 + 20]).toBe(RED);
    expect(layer(e)[20 * 32 + 21]).toBe(BLUE);
    // As a stencil, in the current color.
    e.setOption('brushOwnColors', false);
    e.setColor('primary', pack(0, 255, 0));
    drag(e, [[20, 25]]);
    expect(layer(e)[25 * 32 + 21]).toBe(pack(0, 255, 0));
    // Saved with the preferences.
    const f = new Editor();
    f.setPreferences(e.getPreferences());
    expect(f.getState().brushes).toHaveLength(1);
    // Deleting it goes back to the normal tip.
    e.deleteBrush(e.getState().brushes[0].id);
    expect(e.getState().options.customBrush).toBeNull();
  });

  it('moves a selection', () => {
    const e = new Editor();
    drag(e, [[0, 0]]);
    e.setTool('select');
    drag(e, [
      [0, 0],
      [1, 1],
    ]);
    e.nudge(2, 0);
    expect(layer(e)[0]).toBe(0);
    expect(layer(e)[2]).not.toBe(0);
    expect(e.getState().selection).toEqual({ x: 2, y: 0, w: 2, h: 2 });
  });

  it('dates each file by its last change', () => {
    const e = new Editor();
    const first = e.getState().activeId;
    const old = { ...e.getDocuments()[0], id: 'old', updatedAt: 1000 };
    e.loadDocuments([e.getDocuments()[0], old], first);
    expect(e.getState().files[1].updatedAt).toBe(1000);
    e.switchFile('old');
    expect(e.getState().files[1].updatedAt).toBe(1000);
    e.setColor('primary', RED);
    drag(e, [[1, 1]]);
    expect(e.getState().files[1].updatedAt).toBeGreaterThan(1000);
  });

  it('keeps separate histories per file', () => {
    const e = new Editor();
    drag(e, [[0, 0]]);
    const first = e.getState().activeId;
    e.newFile(16, 16);
    expect(e.getState().canUndo).toBe(false);
    e.switchFile(first);
    expect(e.getState().canUndo).toBe(true);
  });

  it('merges layers down', () => {
    const e = new Editor();
    drag(e, [[0, 0]]);
    e.addLayer();
    drag(e, [[1, 0]]);
    e.mergeDown();
    expect(e.getState().doc.layers).toHaveLength(1);
    expect(painted(e)).toBe(2);
  });

  it('rotates the selection by 90° clockwise, and back after four turns', () => {
    const e = new Editor();
    const px = layer(e);
    const W = e.getState().doc.width;
    // A 3×1 bar with a marked left end, selected.
    px[4 * W + 4] = RED;
    px[4 * W + 5] = 1;
    px[4 * W + 6] = 1;
    e.setTool('select');
    drag(e, [
      [4, 4],
      [6, 4],
    ]);
    const before = [...layer(e)];
    e.rotate();
    // The bar becomes vertical around the same center, the left end on top.
    expect(e.getState().selection).toEqual({ x: 5, y: 3, w: 1, h: 3 });
    const after = layer(e);
    expect(after[3 * W + 5]).toBe(RED);
    expect(after[4 * W + 5]).toBe(1);
    expect(after[5 * W + 5]).toBe(1);
    expect(after[4 * W + 4]).toBe(0);
    for (let i = 0; i < 3; i++) e.rotate();
    expect([...layer(e)]).toEqual(before);
    e.undo();
    expect(layer(e)[4 * W + 4]).toBe(0);
  });

  it('draws the new shapes, outlined and filled', () => {
    for (const tool of ['roundRect', 'triangle', 'star'] as const) {
      const e = new Editor();
      e.setTool(tool);
      drag(e, [
        [2, 2],
        [14, 14],
      ]);
      const outline = painted(e);
      expect(outline).toBeGreaterThan(10);
      e.undo();
      e.setOption('filled', true);
      drag(e, [
        [2, 2],
        [14, 14],
      ]);
      expect(painted(e)).toBeGreaterThan(outline);
    }
  });

  it('shades darker and lightens lighter with palette colors', () => {
    const GREEN = pack(0x38, 0xb7, 0x64);
    const brightness = (c: number) => (c & 0xff) + ((c >> 8) & 0xff) + ((c >> 16) & 0xff);
    for (const [tool, darker] of [
      ['shade', true],
      ['lighten', false],
    ] as const) {
      const e = new Editor();
      // A file starts with the colors of its drawing: these tests need a preset.
      e.setPalettePreset('sweetie16');
      e.setColor('primary', GREEN);
      drag(e, [[5, 5]]);
      const before = layer(e)[5 * 32 + 5];
      e.setTool(tool);
      drag(e, [[5, 5]]);
      const after = layer(e)[5 * 32 + 5];
      expect(after).not.toBe(before);
      expect(brightness(after) < brightness(before)).toBe(darker);
    }
  });

  it('adjusts colors with a live preview, then as one undo step', () => {
    const e = new Editor();
    // A file starts with the colors of its drawing: these tests need a preset.
    e.setPalettePreset('sweetie16');
    const RED_HUE = { hue: 120, saturation: 100, brightness: 100 };
    e.setColor('primary', RED);
    drag(e, [
      [0, 0],
      [3, 0],
    ]);
    const before = [...layer(e)];
    e.beginAdjust(false);
    e.previewAdjust(RED_HUE);
    expect(layer(e)[0]).toBe(pack(0, 255, 0));
    e.cancelAdjust();
    expect([...layer(e)]).toEqual(before);

    // Limited to the selection, and one undo step.
    e.setTool('select');
    drag(e, [
      [0, 0],
      [1, 0],
    ]);
    e.beginAdjust(false);
    e.previewAdjust(RED_HUE);
    e.applyAdjust(RED_HUE, true);
    expect(layer(e)[1]).toBe(pack(0, 255, 0));
    expect(layer(e)[2]).toBe(RED);
    const adapted = e.getState().palette.colors;
    expect(adapted).not.toContain(pack(0x1a, 0x1c, 0x2c));
    // Undo puts back the pixels and the palette together, redo both again.
    e.undo();
    expect(layer(e)[1]).toBe(RED);
    expect(e.getState().palette.colors).toContain(pack(0x1a, 0x1c, 0x2c));
    e.redo();
    expect(e.getState().palette.colors).toEqual(adapted);
  });

  it('remaps the background too when asked, in the same undo step', () => {
    const e = new Editor();
    const BLUE = pack(0, 0, 255);
    const GREEN = pack(0, 255, 0);
    e.setBackground(BLUE);
    e.setColor('primary', RED);
    drag(e, [[0, 0]]);
    e.beginAdjust(false);
    // Counted where nothing covers it: every pixel but the red one.
    const { width, height } = e.getState().doc;
    expect(e.adjustedColors(true).get(BLUE)).toBe(width * height - 1);
    expect(e.adjustedColors().has(BLUE)).toBe(false);
    const toGreen = (c: number) => (c === BLUE ? GREEN : c);
    e.previewMap(toGreen, null, true);
    expect(e.getState().doc.background).toBe(GREEN);
    e.previewMap(toGreen, null, false);
    expect(e.getState().doc.background).toBe(BLUE);
    e.previewMap(toGreen, null, true);
    e.cancelAdjust();
    expect(e.getState().doc.background).toBe(BLUE);
    e.beginAdjust(false);
    e.applyMap(toGreen, null, true);
    expect(e.getState().doc.background).toBe(GREEN);
    e.undo();
    expect(e.getState().doc.background).toBe(BLUE);
    expect(layer(e)[0]).toBe(RED);
  });

  it('tells the panels when a remap preview changes the background', () => {
    const e = new Editor();
    const BLUE = pack(0, 0, 255);
    const GREEN = pack(0, 255, 0);
    e.setBackground(BLUE);
    e.beginAdjust(false);
    let told = 0;
    e.subscribe(() => told++);
    e.previewMap((c) => (c === BLUE ? GREEN : c), null, true);
    expect(told).toBeGreaterThan(0);
    expect(e.getState().doc.background).toBe(GREEN);
  });

  describe('adjusting an animation', () => {
    const BLUE = pack(0, 0, 255);
    const GREEN = pack(0, 255, 0);
    // Three frames with a red pixel at 0; a blue one at 1 on the last frame only. Shows the first.
    const animation = () => {
      const e = new Editor();
      e.setColor('primary', RED);
      drag(e, [[0, 0]]);
      e.addFrame();
      e.addFrame();
      e.setColor('primary', BLUE);
      drag(e, [[1, 0]]);
      e.setFrame(0);
      return e;
    };
    const on = (e: Editor, f: number) => {
      const doc = e.getState().doc;
      return celOf(doc, doc.layers[doc.activeLayer], f).pixels;
    };
    const frames = (e: Editor) => [0, 1, 2].map((f) => [...on(e, f)]);
    const toGreen = (c: number) => (c === RED || c === BLUE ? GREEN : c);

    it('remaps every frame as one undo step', () => {
      const e = animation();
      e.beginAdjust(false, true);
      e.applyMap(toGreen, null);
      expect(on(e, 0)[0]).toBe(GREEN);
      expect(on(e, 2)[0]).toBe(GREEN);
      e.undo();
      expect(on(e, 0)[0]).toBe(RED);
      expect(on(e, 2)[0]).toBe(RED);
    });

    it("puts the palette remapped to in the file's place, and undo brings the old one back", () => {
      const e = animation();
      e.setPalettePreset('sweetie16');
      const before = e.getState().palette;
      e.beginAdjust(false, true);
      const pico = { key: 'pico8', colors: [RED, GREEN] };
      e.previewMap(toGreen, pico);
      expect(e.getState().palette.key).toBe('pico8');
      e.applyMap(toGreen, pico);
      expect(e.getState().palette.key).toBe('pico8');
      expect(e.getState().palette.colors).toEqual([RED, GREEN]);
      e.undo();
      expect(e.getState().palette.key).toBe('sweetie16');
      expect(e.getState().palette.colors).toEqual(before.colors);
    });

    it('takes the palette remapped to even from the colors of the drawing', () => {
      const e = animation();
      e.setPalettePreset('drawing');
      e.beginAdjust(false, true);
      e.applyMap(toGreen, { key: 'pico8', colors: [RED, GREEN] });
      expect(e.getState().palette.key).toBe('pico8');
    });

    it('remaps a color found only on another frame', () => {
      const e = animation();
      e.beginAdjust(false);
      expect(e.adjustedColors().has(BLUE)).toBe(false);
      e.cancelAdjust();
      e.beginAdjust(false, true);
      expect(e.adjustedColors().get(RED)).toBe(3);
      expect(e.adjustedColors().has(BLUE)).toBe(true);
      e.applyMap(toGreen, null);
      expect(on(e, 2)[1]).toBe(GREEN);
    });

    it('leaves every frame as it was when cancelled', () => {
      const e = animation();
      const before = frames(e);
      e.beginAdjust(false, true);
      e.previewMap(toGreen, null);
      expect(on(e, 0)[0]).toBe(GREEN);
      e.cancelAdjust();
      expect(frames(e)).toEqual(before);
    });

    it('changes only the shown frame without all frames', () => {
      const e = animation();
      e.beginAdjust(false, false);
      e.applyMap(toGreen, null);
      expect(on(e, 0)[0]).toBe(GREEN);
      expect(on(e, 1)[0]).toBe(RED);
      expect(on(e, 2)[0]).toBe(RED);
      expect(on(e, 2)[1]).toBe(BLUE);
    });

    it('outlines every frame', () => {
      const e = animation();
      const { width } = e.getState().doc;
      e.beginAdjust(false, true);
      e.applyChange((base, w, rect) =>
        outlinePixels(base, w, rect, { place: 'outside', corners: false, color: GREEN }),
      );
      // Below the red pixel, on every frame.
      for (const f of [0, 1, 2]) expect(on(e, f)[width]).toBe(GREEN);
      e.undo();
      for (const f of [0, 1, 2]) expect(on(e, f)[width]).toBe(0);
    });
  });

  it('previews the adjustment on the palette, and cancelling gives it back', () => {
    const e = new Editor();
    // A file starts with the colors of its drawing: these tests need a preset.
    e.setPalettePreset('sweetie16');
    const before = e.getState().palette.colors;
    e.beginAdjust(true);
    e.previewAdjust({ hue: 90, saturation: 100, brightness: 100 }, true);
    expect(e.getState().palette.colors).not.toEqual(before);
    e.previewAdjust({ hue: 90, saturation: 100, brightness: 100 }, false);
    expect(e.getState().palette.colors).toEqual(before);
    e.previewAdjust({ hue: 90, saturation: 100, brightness: 100 }, true);
    e.cancelAdjust();
    expect(e.getState().palette.colors).toEqual(before);
  });

  it('reorders layers to any position, as one undo step', () => {
    const e = new Editor();
    e.addLayer();
    e.addLayer();
    const names = () => e.getState().doc.layers.map((l) => l.name);
    const before = names();
    e.reorderLayer(0, 2);
    expect(names()).toEqual([before[1], before[2], before[0]]);
    expect(e.getState().doc.activeLayer).toBe(2);
    e.undo();
    expect(names()).toEqual(before);
  });

  it('brings a deleted layer back where it was', () => {
    const e = new Editor();
    e.addLayer();
    e.addLayer();
    e.setActiveLayer(1);
    const names = () => e.getState().doc.layers.map((l) => l.name);
    const before = names();
    expect(e.deleteLayer()).toBe(true);
    drag(e, [[0, 0]]);
    expect(e.restoreDeleted()).toBe(true);
    expect(names()).toEqual(before);
    expect(e.getState().doc.activeLayer).toBe(1);
    expect(e.restoreDeleted()).toBe(false);
  });

  it("doesn't restore a layer that undo already brought back", () => {
    const e = new Editor();
    e.addLayer();
    e.deleteLayer();
    e.undo();
    expect(e.restoreDeleted()).toBe(false);
    expect(e.getState().doc.layers).toHaveLength(2);
  });

  it("doesn't restore a layer after the canvas was resized", () => {
    const e = new Editor();
    e.addLayer();
    e.deleteLayer();
    e.resize(16, 16);
    expect(e.restoreDeleted()).toBe(false);
    expect(e.getState().doc.layers).toHaveLength(1);
  });

  it('brings a deleted file back with its history', () => {
    const e = new Editor();
    e.setColor('primary', RED);
    drag(e, [[0, 0]]);
    const id = e.getState().activeId;
    e.newFile(16, 16);
    e.switchFile(id);
    expect(e.deleteFile(id)).toBe(true);
    expect(e.getState().files).toHaveLength(1);
    expect(e.restoreDeleted()).toBe(true);
    expect(e.getState().files.map((f) => f.id)[0]).toBe(id);
    expect(e.getState().activeId).toBe(id);
    expect(painted(e)).toBe(1);
    e.undo();
    expect(painted(e)).toBe(0);
  });

  it('restores the last deleted file without keeping the temporary blank file', () => {
    const e = new Editor();
    const id = e.getState().activeId;

    expect(e.deleteFile(id)).toBe(true);
    expect(e.getState().files).toHaveLength(1);
    expect(e.getState().activeId).not.toBe(id);

    expect(e.restoreDeleted()).toBe(true);
    expect(e.getState().activeId).toBe(id);
    expect(e.getState().files.map((f) => f.id)).toEqual([id]);
  });

  it("doesn't paint on a locked layer", () => {
    const e = new Editor();
    const notices: string[] = [];
    e.onNotice((n) => notices.push(n.type));
    e.setColor('primary', RED);
    e.setLayerLocked(0, true);
    drag(e, [[0, 0]]);
    e.fill();
    e.flip(true);
    expect(painted(e)).toBe(0);
    expect(notices).toEqual(['layerLocked', 'layerLocked', 'layerLocked']);
    e.setLayerLocked(0, false);
    drag(e, [[0, 0]]);
    expect(painted(e)).toBe(1);
  });

  it("doesn't merge into a locked layer or adjust it", () => {
    const e = new Editor();
    e.setLayerLocked(0, true);
    e.addLayer();
    e.mergeDown();
    expect(e.getState().doc.layers).toHaveLength(2);
    e.beginAdjust(false);
    expect(e.isAdjusting).toBe(true);
    e.cancelAdjust();
    e.setActiveLayer(0);
    e.beginAdjust(false);
    expect(e.isAdjusting).toBe(false);
  });

  it('solos a layer, then shows every layer again', () => {
    const e = new Editor();
    e.addLayer();
    e.addLayer();
    const visible = () => e.getState().doc.layers.map((l) => l.visible);
    e.setLayerVisible(0, false);
    e.soloLayer(1);
    expect(visible()).toEqual([false, true, false]);
    e.soloLayer(1);
    expect(visible()).toEqual([true, true, true]);
    e.undo();
    expect(visible()).toEqual([false, true, false]);
  });

  it('merges the visible layers into the lowest visible one', () => {
    const e = new Editor();
    e.setColor('primary', RED);
    drag(e, [[0, 0]]);
    e.addLayer();
    drag(e, [[1, 0]]);
    e.addLayer();
    drag(e, [[2, 0]]);
    e.setLayerVisible(2, false);
    e.mergeVisible();
    const { layers, activeLayer } = e.getState().doc;
    expect(layers).toHaveLength(2);
    expect(activeLayer).toBe(0);
    expect([...layers[0].pixels.slice(0, 3)].map(Boolean)).toEqual([true, true, false]);
    e.undo();
    expect(e.getState().doc.layers).toHaveLength(3);
  });

  it('remembers the last colors painted with', () => {
    const e = new Editor();
    const colors = Array.from({ length: 10 }, (_, i) => pack(i * 20, 0, 0));
    for (const c of colors) {
      e.setColor('primary', c);
      drag(e, [[0, 0]]);
      e.undo();
    }
    e.setColor('primary', colors[5]);
    drag(e, [[1, 1]]);
    const recent = e.getState().recent;
    expect(recent).toHaveLength(8);
    expect(recent[0]).toBe(colors[5] >>> 0);
    expect(recent.filter((c) => c === colors[5] >>> 0)).toHaveLength(1);
    expect(e.getPreferences().recent).toEqual(recent);
  });

  it("doesn't count colors that were only picked, or the eraser", () => {
    const e = new Editor();
    e.setColor('primary', RED);
    e.setTool('eraser');
    drag(e, [[0, 0]]);
    expect(e.getState().recent).toEqual([]);
  });

  it('moves a palette color to another position', () => {
    const e = new Editor();
    // A file starts with the colors of its drawing: these tests need a preset.
    e.setPalettePreset('sweetie16');
    const before = e.getState().palette.colors;
    e.movePaletteColor(0, 3);
    const after = e.getState().palette;
    expect(after.key).toBe('custom');
    expect(after.colors[3]).toBe(before[0]);
    expect(after.colors.slice(0, 3)).toEqual(before.slice(1, 4));
    expect([...after.colors].sort()).toEqual([...before].sort());
    e.movePaletteColor(3, 0);
    expect(e.getState().palette.colors).toEqual(before);
  });

  it('deletes the custom palette only when it is not in use', () => {
    const e = new Editor();
    e.setPaletteColors([RED]);
    e.deleteCustomPalette();
    expect(e.getState().palette.custom).toEqual([RED]);
    e.setPalettePreset('pico8');
    e.deleteCustomPalette();
    expect(e.getState().palette.custom).toBeNull();
    expect(e.getState().palette.key).toBe('pico8');
  });

  describe('several layers', () => {
    // Four layers named 0..3 (bottom to top), with a pixel each at x = its index.
    const four = () => {
      const e = new Editor();
      e.setColor('primary', RED);
      drag(e, [[0, 0]]);
      for (let i = 1; i < 4; i++) {
        e.addLayer();
        drag(e, [[i, 0]]);
      }
      e.getState().doc.layers.forEach((_, i) => e.renameLayer(i, String(i)));
      return e;
    };
    const names = (e: Editor) =>
      e
        .getState()
        .doc.layers.map((l) => l.name)
        .join('');
    const picked = (e: Editor) =>
      e
        .getState()
        .doc.layers.filter((l) => e.getState().selectedLayers.includes(l.id))
        .map((l) => l.name)
        .join('');

    it('selects with a click, Cmd/Ctrl+click and Shift+click', () => {
      const e = four();
      e.selectLayer(0, 'single');
      e.selectLayer(2, 'range');
      expect(picked(e)).toBe('012');
      expect(e.getState().doc.activeLayer).toBe(2);
      e.selectLayer(1, 'toggle');
      expect(picked(e)).toBe('02');
      e.selectLayer(3, 'toggle');
      expect(picked(e)).toBe('023');
      e.selectLayer(1, 'single');
      expect(picked(e)).toBe('1');
    });

    it('deletes the selected layers, and brings them back', () => {
      const e = four();
      e.selectLayer(1, 'single');
      e.selectLayer(3, 'toggle');
      expect(e.deleteLayers()).toBe(2);
      expect(names(e)).toBe('02');
      expect(e.restoreDeleted()).toBe(true);
      expect(names(e)).toBe('0123');
      expect(picked(e)).toBe('13');
    });

    it('merges the selected layers into the lowest one', () => {
      const e = four();
      e.selectLayer(1, 'single');
      e.selectLayer(3, 'toggle');
      e.mergeLayers();
      expect(names(e)).toBe('012');
      expect([...e.getState().doc.layers[1].pixels.slice(0, 4)].map(Boolean)).toEqual([
        false,
        true,
        false,
        true,
      ]);
      e.undo();
      expect(names(e)).toBe('0123');
    });

    it('brings a layer to the front or sends it to the back, in one undo step', () => {
      const e = four();
      e.setActiveLayer(1);
      e.moveLayerToEnd(1);
      expect(names(e)).toBe('0231');
      expect(e.canMoveLayer(1)).toBe(false);
      e.moveLayerToEnd(-1);
      expect(names(e)).toBe('1023');
      e.undo();
      expect(names(e)).toBe('0231');
    });

    it('finds what a right-click with the Move tool opens the menu of', () => {
      const e = four();
      expect(e.menuTargetAt({ x: 2, y: 0 })).toEqual({ layer: 2 });
      expect(e.menuTargetAt({ x: 5, y: 5 })).toBeNull();
      e.selectLayer(2, 'single');
      e.selectLayer(3, 'range');
      e.groupSelection();
      const group = e.getState().doc.layers[3].group;
      expect(e.menuTargetAt({ x: 3, y: 0 })).toEqual({ group });
    });

    it('moves the selected layers together', () => {
      const e = four();
      e.selectLayer(0, 'single');
      e.selectLayer(1, 'range');
      e.moveLayersTo(4);
      expect(names(e)).toBe('2301');
      e.moveLayersTo(0);
      expect(names(e)).toBe('0123');
    });

    it('flattens the image, dropping hidden layers', () => {
      const e = four();
      e.setLayerVisible(2, false);
      e.flattenImage();
      const { layers } = e.getState().doc;
      expect(layers).toHaveLength(1);
      expect([...layers[0].pixels.slice(0, 4)].map(Boolean)).toEqual([true, true, false, true]);
      e.undo();
      expect(names(e)).toBe('0123');
    });
  });

  describe('symmetry axes', () => {
    const at = (e: Editor, x: number, y = 0) =>
      e.getState().doc.layers[0].pixels[y * e.getState().doc.width + x];

    it('mirrors around a moved axis, between pixels or through one', () => {
      const e = new Editor();
      e.setColor('primary', RED);
      e.setView('mirrorX', true);
      e.setMirrorAxis('x', 10); // between pixels 9 and 10
      drag(e, [[7, 0]]);
      expect(at(e, 12)).toBe(RED);
      e.setMirrorAxis('x', 20.5); // through the middle of pixel 20
      drag(e, [[18, 1]]);
      expect(at(e, 22, 1)).toBe(RED);
    });

    it('snaps to half pixels, stays on the canvas, and goes back to the center', () => {
      const e = new Editor();
      e.setMirrorAxis('x', 7.3);
      expect(e.getState().doc.axisX).toBe(7.5);
      e.setMirrorAxis('y', -4);
      expect(e.getState().doc.axisY).toBe(0);
      e.setMirrorAxis('x', null);
      expect(e.getState().doc.axisX).toBeUndefined();
      e.setMirrorAxis('y', 16); // the center of a 32 px canvas
      expect(e.getState().doc.axisY).toBeUndefined();
    });

    it('marks the board changed, so the autosave keeps a moved axis', () => {
      const e = new Editor();
      e.getState().doc.updatedAt = 1000;
      e.setMirrorAxis('x', 10);
      expect(e.getState().doc.updatedAt).toBeGreaterThan(1000);
    });

    it('stays where it was moved when a drawing step is undone', () => {
      const e = new Editor();
      e.setColor('primary', RED);
      drag(e, [[1, 1]]);
      e.setMirrorAxis('x', 10);
      e.undo();
      expect(e.getState().doc.axisX).toBe(10);
      e.redo();
      expect(e.getState().doc.axisX).toBe(10);
    });

    it('keeps moved axes in files and when resizing', () => {
      const e = new Editor();
      e.setMirrorAxis('x', 10);
      const back = documentFromJson(documentToJson(e.getState().doc));
      expect(back.axisX).toBe(10);
      expect(back.axisY).toBeUndefined();
      e.resize(40, 32);
      expect(e.getState().doc.axisX).toBe(14);
    });
  });
});

describe('Eraser', () => {
  it('erases even with the Blend option on', () => {
    const e = new Editor();
    e.setColor('primary', RED);
    drag(e, [
      [0, 0],
      [3, 0],
    ]);
    e.setOption('blend', true);
    e.setTool('eraser');
    drag(e, [
      [0, 0],
      [3, 0],
    ]);
    expect(painted(e)).toBe(0);
  });
});

describe('replaceColor', () => {
  it('replaces a color in the drawing and the palette, as one undo step', () => {
    const e = new Editor();
    const BLUE = pack(0, 0, 255);
    e.setPaletteColors([RED, pack(0, 255, 0)]);
    e.setColor('primary', RED);
    drag(e, [
      [0, 0],
      [2, 0],
    ]);
    expect(e.replaceColor(RED, BLUE)).toBe(3);
    expect([...layer(e)].filter((c) => c === BLUE)).toHaveLength(3);
    expect(e.getState().palette.colors).toEqual([BLUE, pack(0, 255, 0)]);
    e.undo();
    expect([...layer(e)].filter((c) => c === RED)).toHaveLength(3);
    expect(e.getState().palette.colors).toEqual([RED, pack(0, 255, 0)]);
    e.redo();
    expect(e.getState().palette.colors).toEqual([BLUE, pack(0, 255, 0)]);
  });

  it('leaves locked layers alone', () => {
    const e = new Editor();
    e.setColor('primary', RED);
    drag(e, [[0, 0]]);
    e.setLayerLocked(0, true);
    expect(e.replaceColor(RED, pack(0, 0, 255))).toBe(0);
    expect(layer(e)[0]).toBe(RED);
  });

  it('replaces it on every frame, as one undo step', () => {
    const e = new Editor();
    const BLUE = pack(0, 0, 255);
    e.setColor('primary', RED);
    drag(e, [[0, 0]]);
    e.addFrame(true);
    e.addFrame(true);
    drag(e, [
      [1, 0],
      [2, 0],
    ]);
    e.setFrame(1);
    expect(e.replaceColor(RED, BLUE)).toBe(3);
    e.setFrame(0);
    expect(layer(e)[0]).toBe(BLUE);
    e.setFrame(2);
    expect([layer(e)[1], layer(e)[2]]).toEqual([BLUE, BLUE]);
    e.undo();
    e.setFrame(2);
    expect([layer(e)[1], layer(e)[2]]).toEqual([RED, RED]);
    e.setFrame(0);
    expect(layer(e)[0]).toBe(RED);
  });
});

describe('Fresh files', () => {
  const ids = (e: Editor) => e.getState().files.map((f) => f.id);

  it('drops a new file left untouched once you leave it', () => {
    const e = new Editor();
    const first = e.getState().activeId;
    e.newFile(16, 16);
    const fresh = e.getState().activeId;
    expect(e.isFresh(fresh)).toBe(true);
    e.switchFile(first);
    expect(ids(e)).toEqual([first]);
  });

  it('keeps it once drawn in or renamed', () => {
    const e = new Editor();
    const first = e.getState().activeId;
    e.newFile(16, 16);
    const drawn = e.getState().activeId;
    e.setColor('primary', RED);
    drag(e, [[1, 1]]);
    e.newFile(8, 8);
    const renamed = e.getState().activeId;
    e.renameFile(renamed, 'Kept');
    e.newFile(8, 8);
    e.switchFile(first);
    expect(ids(e)).toEqual([first, drawn, renamed]);
  });

  it('drops the previous fresh file when another one is created', () => {
    const e = new Editor();
    e.newFile(16, 16);
    const a = e.getState().activeId;
    e.newFile(32, 32);
    expect(ids(e)).not.toContain(a);
  });
});

describe('picking the background color', () => {
  it('takes a color from the canvas once, as one step, and goes back to the tool', () => {
    const e = new Editor();
    e.newFile(4, 4, 'Bg');
    const RED = pack(255, 0, 0);
    e.getState().doc.layers[0].pixels[0] = RED;
    e.setTool('pencil');
    e.pickBackground();
    expect(e.getState()).toMatchObject({ tool: 'picker', pickingBackground: true });
    e.beginStroke({ x: 0, y: 0 }, false, { shift: false });
    e.endStroke();
    expect(e.getState().doc.background).toBe(RED);
    expect(e.getState()).toMatchObject({ tool: 'pencil', pickingBackground: false });
    // The primary color stays.
    expect(e.getState().primary).not.toBe(RED);
    e.undo();
    expect(e.getState().doc.background).not.toBe(RED);
    // Escape, or another tool: nothing picked, the color as it was.
    e.pickBackground();
    e.cancelBackgroundPick();
    expect(e.getState()).toMatchObject({ tool: 'pencil', pickingBackground: false });
  });
});

describe('boards from another tab', () => {
  it('joins new ones, replaces known ones, and leaves the active board alone', () => {
    const e = new Editor();
    e.newFile(4, 4, 'Mine');
    const mine = e.getState().doc;
    const other = createDocument('Theirs', 4, 4);
    e.adoptDocuments([other]);
    expect(e.getState().files.map((f) => f.name)).toContain('Theirs');
    expect(e.getState().doc.id).toBe(mine.id);
    // Known elsewhere as renamed: taken as stored, unless it's the board being worked on here.
    const renamed = { ...other, name: 'Theirs renamed' };
    e.adoptDocuments([renamed, { ...mine, name: 'Not here' }]);
    expect(e.getState().files.map((f) => f.name)).toContain('Theirs renamed');
    expect(e.getState().doc.name).toBe('Mine');
  });
});

describe('the stabilizer', () => {
  it('shows its string while drawing, and goes on to the pointer on release', () => {
    const e = new Editor();
    e.newFile(16, 4, 'S');
    const RED = pack(255, 0, 0);
    e.setColor('primary', RED);
    e.setTool('pencil');
    e.setOption('pixelPerfect', false);
    e.setOption('stabilizer', 3);
    e.beginStroke({ x: 0, y: 1 }, false, { shift: false });
    for (let x = 1; x <= 10; x++) e.moveStroke({ x, y: 1 }, { shift: false });
    // The string: the pixel being painted lags 3 behind the pointer.
    expect(e.stabilizerString()).toEqual({ at: { x: 7, y: 1 }, pointer: { x: 10, y: 1 } });
    const px = () => e.getState().doc.layers[0].pixels;
    expect(px()[1 * 16 + 10]).toBe(0);
    e.endStroke();
    // On release, the stroke reaches the pointer.
    expect(px()[1 * 16 + 10]).toBe(RED);
    expect(e.stabilizerString()).toBeNull();
  });
});

describe('the eyedropper and the reference image', () => {
  it('picks the reference where nothing is drawn, the drawing elsewhere', () => {
    const e = new Editor();
    e.newFile(8, 8, 'R');
    const RED = pack(255, 0, 0);
    const TEAL = pack(0, 128, 128);
    e.getState().doc.layers[0].pixels[0] = RED;
    e.setReference({
      src: 'data:image/png;base64,',
      width: 8,
      height: 8,
      x: 0,
      y: 0,
      w: 8,
      h: 8,
      opacity: 0.3,
      visible: true,
    });
    e.setReferenceSampler(() => TEAL);
    const pick = (x: number, y: number) => {
      e.setTool('picker');
      e.beginStroke({ x, y }, false, { shift: false });
      e.endStroke();
      return e.getState().primary;
    };
    expect(pick(0, 0)).toBe(RED);
    // Its full color, whatever its opacity on screen.
    expect(pick(3, 3)).toBe(TEAL);
    // Hidden, it isn't picked: nothing is there.
    e.updateReference({ visible: false });
    expect(pick(3, 3)).toBe(0);
  });
});

describe('removing the reference image', () => {
  it('comes back with Undo, and goes again with Redo', () => {
    const e = new Editor();
    e.newFile(8, 8, 'R');
    const reference = {
      src: 'data:image/png;base64,',
      width: 8,
      height: 8,
      x: 0,
      y: 0,
      w: 8,
      h: 8,
      opacity: 0.5,
      visible: true,
    };
    e.setReference(reference);
    e.setReference(null);
    expect(e.getState().doc.reference).toBeUndefined();
    expect(e.getState().canUndo).toBe(true);
    e.undo();
    expect(e.getState().doc.reference).toMatchObject({ opacity: 0.5 });
    e.redo();
    expect(e.getState().doc.reference).toBeUndefined();
    // Brought back by the toast's Undo first: Ctrl+Z then has nothing of it to undo.
    e.undo();
    e.setReference(null);
    e.setReference(reference);
    e.undo();
    expect(e.getState().doc.reference).toBeDefined();
  });
});

describe('download all', () => {
  it("gives each file's boards, the way its own .baipix holds them", () => {
    const e = new Editor();
    e.newFile(8, 8, 'Slime');
    e.addBoard(20, 0, 8, 8, 'Jump');
    const slime = e.getState().files.find((f) => f.name === 'Slime')!;
    e.newFile(16, 16, 'Car');
    const car = e.getState().files.find((f) => f.name === 'Car')!;
    expect(e.boardsOfFile(slime.id).map((d) => d.name)).toHaveLength(2);
    expect(e.boardsOfFile(car.id).map((d) => d.width)).toEqual([16]);
    expect(e.boardsOfFile('nope')).toEqual([]);
  });
});
