import { describe, expect, it } from 'vitest';

import { pack } from '../src/engine/color';
import { PaletteIndex } from '../src/engine/palette';
import { createStampColorMap } from '../src/engine/stampColors';

describe('Stamp color mapping', () => {
  it('maps each source color to the nearest palette color', () => {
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
    );

    expect(mapping.get(sourceDark)).toBe(palette.nearest(sourceDark));
    expect(mapping.get(sourceMiddle)).toBe(palette.nearest(sourceMiddle));
    expect(mapping.get(sourceLight)).toBe(palette.nearest(sourceLight));

    for (const color of mapping.values()) {
      expect(colors).toContain(color);
    }

    expect(mapping.has(0)).toBe(false);
  });
});
