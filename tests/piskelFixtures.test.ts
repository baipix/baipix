import { readFile } from 'node:fs/promises';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

import { pack } from '../src/engine/color';
import { fromPiskel } from '../src/engine/import/piskel';
import type { PixelBlock } from '../src/engine/region';

const PNG_PREFIX = 'data:image/png;base64,';
const RED = pack(255, 0, 0);
const GREEN = pack(0, 255, 0);
const BLUE = pack(0, 0, 255);
const YELLOW = pack(255, 255, 0);

// Minimal RGBA8 / filter-None PNG decoder for testing embedded fixture chunks in Node.
function decodePngDataUrl(dataUrl: string): PixelBlock {
  const bytes = Buffer.from(dataUrl.slice(PNG_PREFIX.length), 'base64');
  let offset = 8; // skip PNG signature
  let width = 0;
  let height = 0;
  const idatParts: Buffer[] = [];

  while (offset < bytes.length) {
    const length = bytes.readUInt32BE(offset);
    const type = bytes.toString('ascii', offset + 4, offset + 8);
    const data = bytes.subarray(offset + 8, offset + 8 + length);

    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
    } else if (type === 'IDAT') {
      idatParts.push(data);
    } else if (type === 'IEND') {
      break;
    }

    offset += 12 + length;
  }

  const raw = inflateSync(Buffer.concat(idatParts));
  const pixels = new Uint32Array(width * height);
  const stride = width * 4 + 1;

  for (let y = 0; y < height; y++) {
    const rowStart = y * stride + 1;
    for (let x = 0; x < width; x++) {
      const i = rowStart + x * 4;
      pixels[y * width + x] = pack(raw[i], raw[i + 1], raw[i + 2], raw[i + 3]);
    }
  }

  return { width, height, pixels };
}

describe('Piskel import fixture', () => {
  it('imports a modelVersion 2 .piskel file with layers, opacity, and frames', async () => {
    const text = await readFile(new URL('./fixtures/piskel/sprite.piskel', import.meta.url), 'utf8');
    const doc = await fromPiskel(text, async (url) => decodePngDataUrl(url));

    expect(doc.name).toBe('Sample Sprite');
    expect([doc.width, doc.height]).toEqual([2, 2]);
    expect(doc.frames?.map((frame) => frame.duration)).toEqual([125, 125]);

    expect(doc.layers.map((layer) => ({ name: layer.name, opacity: layer.opacity }))).toEqual([
      { name: 'Background', opacity: 0.5 },
      { name: 'Foreground', opacity: 1 },
    ]);

    expect(doc.layers[0].pixels[0]).toBe(RED);
    expect(doc.layers[0].cels?.[1]?.pixels[0]).toBe(GREEN);
    expect(doc.layers[1].pixels[0]).toBe(BLUE);
    expect(doc.layers[1].cels?.[1]?.pixels[0]).toBe(YELLOW);
  });
});
