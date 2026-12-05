import { pack, type Color } from './color';
import type { PixelBlock } from './region';

export type NatureStampId = 'grass' | 'leaves' | 'stones' | 'clouds';

export interface NatureStampPreset {
  id: NatureStampId;
  labelKey: `stamp.${NatureStampId}`;
  allowVerticalFlip: boolean;
  variants: readonly PixelBlock[];
}

/**
 * Creates a pixel-art placeholder. A dot represents a transparent pixel.
 * Other characters refer to colors in the palette.
 */
function pixelArt(rows: readonly string[], palette: Readonly<Record<string, Color>>): PixelBlock {
  const width = rows[0].length;
  const height = rows.length;
  const pixels = new Uint32Array(width * height);

  rows.forEach((row, y) => {
    if (row.length !== width) {
      throw new Error('Nature stamp variants must have equal row widths');
    }

    for (let x = 0; x < width; x++) {
      const symbol = row[x];

      if (symbol === '.') {
        continue;
      }

      const color = palette[symbol];

      if (color === undefined) {
        throw new Error(`Unknown nature stamp pixel: ${symbol}`);
      }

      pixels[y * width + x] = color;
    }
  });

  return { width, height, pixels };
}

const green = {
  G: pack(80, 160, 65),
  g: pack(45, 110, 50),
  L: pack(150, 195, 90),
};

const stone = {
  l: pack(85, 100, 110),
  M: pack(135, 150, 155),
  H: pack(190, 200, 195),
};

const cloud = {
  c: pack(125, 190, 220),
  W: pack(245, 248, 245),
};

export const NATURE_STAMP_PRESETS: readonly NatureStampPreset[] = [
  {
    id: 'grass',
    labelKey: 'stamp.grass',
    allowVerticalFlip: false,
    variants: [
      pixelArt(['...G...', '..GG...', '.G.G.G.', 'GGGGGGG', '..G.G..', '...g...'], green),
      pixelArt(['..G.G..', '.GGGGG.', 'GG.G.GG', 'GGGGGGG', '.G...G.', '..g.g..'], green),
    ],
  },
  {
    id: 'leaves',
    labelKey: 'stamp.leaves',
    allowVerticalFlip: true,
    variants: [
      pixelArt(['....G..', '...GGG.', '..GGGGG', '.GGGGGG', '..GGGGG', '...GGG.', '....g..'], green),
      pixelArt(['...g...', '..GGG..', '.GGGGG.', 'GGGGGGG', '.GGGGG.', '..GGG..', '...G...'], green),
    ],
  },
  {
    id: 'stones',
    labelKey: 'stamp.stones',
    allowVerticalFlip: true,
    variants: [
      pixelArt(['........', '..lll...', '.lHMMH..', 'lHMMMMl.', '.lMMMMl.', '..llll..', '........'], stone),
      pixelArt(['........', '...lll..', '..lHHMl.', '.lMMMMMl', '..lMMMl.', '...lll..', '........'], stone),
    ],
  },
  {
    id: 'clouds',
    labelKey: 'stamp.clouds',
    allowVerticalFlip: false,
    variants: [
      pixelArt(['........', '...cc...', '..cWWc..', '.cWWWWc.', '..cWWWWc', '...cccc.'], cloud),
      pixelArt(['........', '..ccc...', '.cWWWc..', 'cWWWWWWc', '.cWWWWc.', '..ccccc.'], cloud),
    ],
  },
];

export function getNatureStampPreset(id: NatureStampId): NatureStampPreset | undefined {
  return NATURE_STAMP_PRESETS.find((preset) => preset.id === id);
}
