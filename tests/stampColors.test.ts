import { describe, expect, it } from 'vitest';

import { pack } from '../src/engine/color';
import { PaletteIndex, presetColors } from '../src/engine/palette';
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

  it('maps every visible shade into the four-color Game Boy palette', () => {
    const sourceColors = [pack(20, 60, 25), pack(55, 105, 40), pack(135, 165, 20), pack(150, 180, 20)];

    const colors = presetColors('gameboy');
    const palette = new PaletteIndex(colors);
    const pixels = new Uint32Array([...sourceColors, 0]);

    const mapping = createStampColorMap(
      {
        width: pixels.length,
        height: 1,
        pixels,
      },
      palette,
    );

    expect(colors).toHaveLength(4);
    expect(palette.size).toBe(4);
    expect(mapping.size).toBe(sourceColors.length);

    for (const sourceColor of sourceColors) {
      expect(mapping.get(sourceColor)).toBe(palette.nearest(sourceColor));
    }

    for (const color of mapping.values()) {
      expect(colors).toContain(color);
    }

    expect(mapping.has(0)).toBe(false);
  });
});
