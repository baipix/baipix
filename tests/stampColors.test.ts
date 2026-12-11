import { describe, expect, it } from 'vitest';

import { pack, toOklab } from '../src/engine/color';
import { PaletteIndex } from '../src/engine/palette';
import { createStampColorMap } from '../src/engine/stampColors';

describe('Stamp color mapping', () => {
  it('maps source shades onto the selected palette ramp', () => {
    const sourceDark = pack(20, 20, 20);
    const sourceMiddle = pack(128, 128, 128);
    const sourceLight = pack(240, 240, 240);

    const paletteDark = pack(0, 0, 0);
    const paletteMiddle = pack(128, 128, 128);
    const paletteLight = pack(255, 255, 255);

    const colors = [paletteDark, paletteMiddle, paletteLight];
    const palette = new PaletteIndex(colors);

    const mapping = createStampColorMap(
      {
        width: 4,
        height: 1,
        pixels: new Uint32Array([sourceDark, 0, sourceMiddle, sourceLight]),
      },
      palette,
      paletteMiddle,
    );

    expect(mapping.get(sourceMiddle)).toBe(paletteMiddle);
    expect(mapping.get(sourceDark)).toBe(paletteDark);
    expect(mapping.get(sourceLight)).toBe(paletteLight);

    for (const color of mapping.values()) {
      expect(colors).toContain(color);
    }

    expect(mapping.has(0)).toBe(false);
    expect(toOklab(mapping.get(sourceDark)!)[0]).toBeLessThan(toOklab(paletteMiddle)[0]);
    expect(toOklab(mapping.get(sourceLight)!)[0]).toBeGreaterThan(toOklab(paletteMiddle)[0]);
  });
});
