import { describe, expect, it } from 'vitest';

import { pack } from '../src/engine/color';
import { MAX_SIZE } from '../src/engine/document';
import { DEFAULT_DURATION, DURATION, MAX_FRAMES } from '../src/engine/frames';
import { buildPiskelDocument, fromPiskel, parsePiskel, PiskelError } from '../src/engine/import/piskel';
import type { PixelBlock } from '../src/engine/region';

const PNG_PREFIX = 'data:image/png;base64,';
const RED = pack(255, 0, 0);
const GREEN = pack(0, 255, 0);
const BLUE = pack(0, 0, 255);
const YELLOW = pack(255, 255, 0);

function makePiskelJson(piskel: Record<string, unknown>, modelVersion = 2): string {
  return JSON.stringify({ modelVersion, piskel });
}

function makeLayerString(layer: Record<string, unknown>): string {
  return JSON.stringify(layer);
}

function makeSheet(width: number, height: number, fill: (x: number, y: number) => number): PixelBlock {
  const pixels = new Uint32Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      pixels[y * width + x] = fill(x, y);
    }
  }
  return { width, height, pixels };
}

describe('parsePiskel', () => {
  it('parses metadata, fps duration, and layer properties', () => {
    const json = makePiskelJson({
      name: '  Slime  ',
      fps: 10,
      width: 4,
      height: 4,
      layers: [
        makeLayerString({
          name: 'Shadow',
          opacity: 0.4,
          frameCount: 2,
          chunks: [{ base64PNG: `${PNG_PREFIX}a`, layout: [[0], [1]] }],
        }),
        makeLayerString({
          name: 'Body',
          opacity: 1,
          frameCount: 2,
          chunks: [{ base64PNG: `${PNG_PREFIX}b`, layout: [[0], [1]] }],
        }),
      ],
    });

    const parsed = parsePiskel(json);

    expect(parsed.name).toBe('Slime');
    expect(parsed.width).toBe(4);
    expect(parsed.height).toBe(4);
    expect(parsed.fps).toBe(10);
    expect(parsed.frameDuration).toBe(100);
    expect(parsed.frameCount).toBe(2);
    expect(parsed.layers.map((l) => ({ name: l.name, opacity: l.opacity }))).toEqual([
      { name: 'Shadow', opacity: 0.4 },
      { name: 'Body', opacity: 1 },
    ]);
  });

  it('defaults fps to 12 when omitted and clamps extreme durations', () => {
    const base = {
      name: 'Hero',
      width: 2,
      height: 2,
      layers: [
        makeLayerString({
          name: 'Layer 1',
          opacity: 1,
          frameCount: 1,
          chunks: [{ base64PNG: `${PNG_PREFIX}a`, layout: [[0]] }],
        }),
      ],
    };

    expect(parsePiskel(makePiskelJson(base)).frameDuration).toBe(83);
    expect(parsePiskel(makePiskelJson({ ...base, fps: 0 })).frameDuration).toBe(DEFAULT_DURATION);
    expect(parsePiskel(makePiskelJson({ ...base, fps: 1000 })).frameDuration).toBe(DURATION.min);
    expect(parsePiskel(makePiskelJson({ ...base, fps: 0.01 })).frameDuration).toBe(DURATION.max);
  });

  it('supports legacy layers with a single base64PNG and no chunks', () => {
    const json = makePiskelJson({
      name: 'Legacy',
      fps: 5,
      width: 2,
      height: 2,
      layers: [
        makeLayerString({
          name: 'Base',
          opacity: 0.75,
          frameCount: 3,
          base64PNG: `${PNG_PREFIX}legacy`,
        }),
      ],
    });

    const parsed = parsePiskel(json);

    expect(parsed.frameCount).toBe(3);
    expect(parsed.layers[0].chunks).toEqual([
      { base64PNG: `${PNG_PREFIX}legacy`, layout: [[0], [1], [2]] },
    ]);
  });

  it('clamps opacity and assigns fallback names', () => {
    const json = makePiskelJson({
      name: '',
      fps: 10,
      width: 2,
      height: 2,
      layers: [
        makeLayerString({
          name: '   ',
          opacity: 1.5,
          frameCount: 1,
          chunks: [{ base64PNG: `${PNG_PREFIX}a`, layout: [[0]] }],
        }),
        makeLayerString({
          name: '',
          opacity: -0.2,
          frameCount: 1,
          chunks: [{ base64PNG: `${PNG_PREFIX}b`, layout: [[0]] }],
        }),
      ],
    });

    const parsed = parsePiskel(json);

    expect(parsed.name).toBe('Untitled');
    expect(parsed.layers[0].name).toBe('Layer 1');
    expect(parsed.layers[0].opacity).toBe(1);
    expect(parsed.layers[1].name).toBe('Layer 2');
    expect(parsed.layers[1].opacity).toBe(0);
  });

  it('rejects invalid JSON, unsupported modelVersion, and empty layers', () => {
    expect(() => parsePiskel('{')).toThrow(PiskelError);
    expect(() =>
      parsePiskel(makePiskelJson({ width: 2, height: 2, layers: [] })),
    ).toThrow(PiskelError);
    expect(() =>
      parsePiskel(makePiskelJson({ width: 2, height: 2, layers: [] }, 3)),
    ).toThrow(PiskelError);
  });

  it('reports canvasTooLarge and tooManyFrames limits', () => {
    const oversized = makePiskelJson({
      width: MAX_SIZE + 1,
      height: 16,
      layers: [
        makeLayerString({
          name: 'Layer 1',
          opacity: 1,
          frameCount: 1,
          chunks: [{ base64PNG: `${PNG_PREFIX}a`, layout: [[0]] }],
        }),
      ],
    });

    try {
      parsePiskel(oversized);
      expect.unreachable('should throw canvasTooLarge');
    } catch (error) {
      expect(error).toBeInstanceOf(PiskelError);
      expect((error as PiskelError).code).toBe('canvasTooLarge');
    }

    const tooMany = makePiskelJson({
      width: 2,
      height: 2,
      layers: [
        makeLayerString({
          name: 'Layer 1',
          opacity: 1,
          frameCount: MAX_FRAMES + 1,
          chunks: [{ base64PNG: `${PNG_PREFIX}a`, layout: [[0]] }],
        }),
      ],
    });

    try {
      parsePiskel(tooMany);
      expect.unreachable('should throw tooManyFrames');
    } catch (error) {
      expect(error).toBeInstanceOf(PiskelError);
      expect((error as PiskelError).code).toBe('tooManyFrames');
    }
  });
});

describe('buildPiskelDocument and fromPiskel', () => {
  it('slices column-major chunk layouts and preserves layers and frame durations', async () => {
    const json = makePiskelJson({
      name: 'Walk',
      fps: 8,
      width: 2,
      height: 2,
      layers: [
        makeLayerString({
          name: 'Background',
          opacity: 0.5,
          frameCount: 4,
          chunks: [
            {
              base64PNG: `${PNG_PREFIX}grid`,
              // Column-major: col 0 has frames [0, 2], col 1 has frames [1, 3].
              layout: [
                [0, 2],
                [1, 3],
              ],
            },
          ],
        }),
        makeLayerString({
          name: 'Sprite',
          opacity: 1,
          frameCount: 4,
          chunks: [
            { base64PNG: `${PNG_PREFIX}part1`, layout: [[0], [1]] },
            { base64PNG: `${PNG_PREFIX}part2`, layout: [[2], [3]] },
          ],
        }),
      ],
    });

    const colorForCell = (col: number, row: number) => {
      if (col === 0 && row === 0) return RED;
      if (col === 1 && row === 0) return GREEN;
      if (col === 0 && row === 1) return BLUE;
      return YELLOW;
    };

    const sheets: Record<string, PixelBlock> = {
      [`${PNG_PREFIX}grid`]: makeSheet(4, 4, (x, y) => colorForCell(Math.floor(x / 2), Math.floor(y / 2))),
      [`${PNG_PREFIX}part1`]: makeSheet(4, 2, (x) => (x < 2 ? RED : GREEN)),
      [`${PNG_PREFIX}part2`]: makeSheet(4, 2, (x) => (x < 2 ? BLUE : YELLOW)),
    };

    const doc = await fromPiskel(json, async (url) => sheets[url]);

    expect(doc.name).toBe('Walk');
    expect(doc.width).toBe(2);
    expect(doc.height).toBe(2);
    expect(doc.activeLayer).toBe(1);
    expect(doc.frames?.map((f) => f.duration)).toEqual([125, 125, 125, 125]);

    expect(doc.layers[0].name).toBe('Background');
    expect(doc.layers[0].opacity).toBe(0.5);
    expect(doc.layers[0].pixels[0]).toBe(RED);
    expect(doc.layers[0].cels?.[1]?.pixels[0]).toBe(GREEN);
    expect(doc.layers[0].cels?.[2]?.pixels[0]).toBe(BLUE);
    expect(doc.layers[0].cels?.[3]?.pixels[0]).toBe(YELLOW);

    expect(doc.layers[1].name).toBe('Sprite');
    expect(doc.layers[1].opacity).toBe(1);
    expect(doc.layers[1].pixels[0]).toBe(RED);
    expect(doc.layers[1].cels?.[1]?.pixels[0]).toBe(GREEN);
    expect(doc.layers[1].cels?.[2]?.pixels[0]).toBe(BLUE);
    expect(doc.layers[1].cels?.[3]?.pixels[0]).toBe(YELLOW);
  });

  it('drops frames metadata for a single-frame piskel', () => {
    const parsed = parsePiskel(
      makePiskelJson({
        name: 'Still',
        fps: 12,
        width: 2,
        height: 2,
        layers: [
          makeLayerString({
            name: 'Only',
            opacity: 1,
            frameCount: 1,
            chunks: [{ base64PNG: `${PNG_PREFIX}only`, layout: [[0]] }],
          }),
        ],
      }),
    );

    const doc = buildPiskelDocument(parsed, [[makeSheet(2, 2, () => RED)]]);

    expect(doc.frames).toBeUndefined();
    expect(doc.activeFrame).toBeUndefined();
    expect(doc.layers[0].cels).toBeUndefined();
    expect(doc.layers[0].pixels[0]).toBe(RED);
  });

  it('rejects chunk images whose dimensions do not match the layout', () => {
    const parsed = parsePiskel(
      makePiskelJson({
        name: 'Mismatch',
        fps: 12,
        width: 4,
        height: 4,
        layers: [
          makeLayerString({
            name: 'Layer 1',
            opacity: 1,
            frameCount: 2,
            chunks: [{ base64PNG: `${PNG_PREFIX}bad`, layout: [[0], [1]] }],
          }),
        ],
      }),
    );

    expect(() => buildPiskelDocument(parsed, [[makeSheet(4, 4, () => RED)]])).toThrow(PiskelError);
  });
});
