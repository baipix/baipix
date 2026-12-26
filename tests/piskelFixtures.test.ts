import { readFile } from 'node:fs/promises';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

import { pack } from '../src/engine/color';
import { fromPiskel } from '../src/engine/import/piskel';
import type { PixelBlock } from '../src/engine/region';

const PNG_PREFIX = 'data:image/png;base64,';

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
  it('imports a real .piskel file from piskelapp/piskel', async () => {
    const text = await readFile(
      new URL('./fixtures/piskel/low-colors-with-transparency.piskel', import.meta.url),
      'utf8',
    );
    const doc = await fromPiskel(text, async (url) => decodePngDataUrl(url));

    expect(doc.name).toBe('low-colors-with-transparency');
    expect([doc.width, doc.height]).toEqual([60, 60]);
    expect(doc.frames?.map((frame) => frame.duration)).toEqual([83, 83]);

    expect(doc.layers).toHaveLength(1);
    expect(doc.layers[0].name).toBe('Layer 1');
    expect(doc.layers[0].opacity).toBe(1);
    expect(doc.layers[0].cels).toHaveLength(2);
    expect(doc.layers[0].pixels.some((pixel) => pixel !== 0)).toBe(true);
    expect(doc.layers[0].cels?.[1]?.pixels.some((pixel) => pixel !== 0)).toBe(true);
  });
});
