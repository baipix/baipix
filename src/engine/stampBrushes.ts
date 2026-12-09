import { pack, type Color } from './color';
import type { PixelBlock } from './region';

export type NatureStampId =
  | 'grassTufts'
  | 'grassBlades'
  | 'tallGrass'
  | 'bushes'
  | 'meadowFlowers'
  | 'dryGrass'
  | 'grassTangle'
  | 'grassBlocks'
  | 'lawn'
  | 'windGrass'
  | 'grassEdge';

export interface NatureStampPreset {
  id: NatureStampId;
  labelKey: `stamp.${NatureStampId}`;
  allowHorizontalFlip: boolean;
  allowVerticalFlip: boolean;
  /** Largest random shift, in pixels, applied to each stamp on both axes. */
  jitter: number;
  variants: readonly PixelBlock[];
}

/**
 * Creates a pixel-art stamp. A dot represents a transparent pixel.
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

const grassTuftsPalette = {
  d: pack(31, 91, 61),
  g: pack(47, 140, 72),
  G: pack(77, 181, 79),
  L: pack(163, 220, 95),
};

const grassBladesPalette = {
  d: pack(31, 107, 61),
  G: pack(79, 174, 79),
  L: pack(127, 207, 92),
};

const tallGrassPalette = {
  d: pack(27, 77, 51),
  g: pack(47, 140, 72),
  G: pack(77, 181, 79),
  L: pack(143, 214, 90),
};

const bushesPalette = {
  o: pack(27, 77, 51),
  d: pack(47, 122, 62),
  g: pack(69, 160, 70),
  G: pack(108, 195, 90),
  L: pack(163, 220, 95),
};

const meadowFlowersPalette = {
  d: pack(31, 107, 61),
  G: pack(79, 174, 79),
  L: pack(127, 207, 92),
  w: pack(244, 244, 244),
  y: pack(255, 205, 117),
  p: pack(239, 125, 154),
};

const dryGrassPalette = {
  b: pack(122, 90, 42),
  o: pack(184, 134, 47),
  y: pack(224, 184, 74),
  l: pack(242, 220, 138),
};

const grassTanglePalette = {
  d: pack(29, 107, 29),
  L: pack(63, 210, 63),
};

const grassBlocksPalette = {
  a: pack(0, 160, 0),
  b: pack(79, 190, 58),
  c: pack(126, 212, 68),
};

const lawnPalette = {
  a: pack(94, 158, 44),
  b: pack(109, 179, 51),
  c: pack(124, 198, 60),
  d: pack(143, 214, 74),
};

const windGrassPalette = {
  l: pack(178, 216, 102),
  m: pack(143, 191, 85),
};

const grassEdgePalette = {
  L: pack(139, 195, 74),
  g: pack(90, 158, 44),
  d: pack(58, 95, 31),
  b: pack(107, 61, 46),
  t: pack(138, 90, 60),
};

export const NATURE_STAMP_PRESETS: readonly NatureStampPreset[] = [
  {
    id: 'grassTufts',
    labelKey: 'stamp.grassTufts',
    allowHorizontalFlip: true,
    allowVerticalFlip: false,
    jitter: 1,
    variants: [
      pixelArt(
        [
          '....L......',
          '....G...L..',
          '.L..G.L.G..',
          '.G.LG.G.G.L',
          '.GGGg.G.GLG',
          'gGgGgGGgGGg',
          'ggdgggdgggd',
          'ddddddddddd',
        ],
        grassTuftsPalette,
      ),
      pixelArt(
        [
          '......L....',
          '..L...G....',
          '..G...G..L.',
          'L.G.L.GL.G.',
          'G.GLG.gG.G.',
          'GgGGgGgGgGG',
          'gdggdggdggg',
          'ddddddddddd',
        ],
        grassTuftsPalette,
      ),
      pixelArt(
        [
          '...........',
          '...........',
          '...L...L...',
          '...G.L.G...',
          'L..G.G.G.L.',
          'GLgGgGgGLG.',
          'gggdgggdggg',
          'ddddddddddd',
        ],
        grassTuftsPalette,
      ),
    ],
  },
  {
    id: 'grassBlades',
    labelKey: 'stamp.grassBlades',
    allowHorizontalFlip: true,
    allowVerticalFlip: false,
    jitter: 2,
    variants: [
      pixelArt(['......L', 'L....G.', '.G..LG.', '.GG.G..', '..GdG..', '...d...'], grassBladesPalette),
      pixelArt(['..L..', 'L.G.L', 'G.G.G', '.GGG.', '..d..'], grassBladesPalette),
      pixelArt(['....L.', 'L..L..', '.G.G.L', '.GGGG.', '..dd..'], grassBladesPalette),
    ],
  },
  {
    id: 'tallGrass',
    labelKey: 'stamp.tallGrass',
    allowHorizontalFlip: true,
    allowVerticalFlip: false,
    jitter: 2,
    variants: [
      pixelArt(
        [
          '....L....',
          '..L.G....',
          '..G.G..L.',
          'L.G.GL.G.',
          'G.GgG..G.',
          'GLgGg.Gg.',
          '.GgGgLGg.',
          '.gGgGGgg.',
          '.ggdGgdg.',
          '..dgdgd..',
          '..ddddd..',
        ],
        tallGrassPalette,
      ),
      pixelArt(
        [
          '......L..',
          '.....LG..',
          '..L..G..L',
          '..G.LG.LG',
          'L.GLG.GG.',
          'G.GG.GgG.',
          '.GgGgGg..',
          '.gGgGgg..',
          '.gdgdgd..',
          '..ddddd..',
        ],
        tallGrassPalette,
      ),
      pixelArt(
        ['..L...L..', '..G.L.G..', 'L.G.G.G.L', 'G.GgGgG.G', '.GgGgGgG.', '.ggdgdgg.', '..ddddd..'],
        tallGrassPalette,
      ),
    ],
  },
  {
    id: 'bushes',
    labelKey: 'stamp.bushes',
    allowHorizontalFlip: true,
    allowVerticalFlip: false,
    jitter: 2,
    variants: [
      pixelArt(
        [
          '...oo.oo....',
          '..oLGoGLoo..',
          '.oGLGGGGGLo.',
          'oGLGgGGgGGGo',
          'oGGGGgGGgGgo',
          'ogGgGGgGgGdo',
          '.ogGgGggGddo',
          '..oggdgggdo.',
          '...oodddoo..',
          '.....ooo....',
        ],
        bushesPalette,
      ),
      pixelArt(
        ['..oooo..', '.oLGGGo.', 'oLGGgGgo', 'oGGgGgdo', 'ogGgGddo', '.oggddo.', '..oooo..'],
        bushesPalette,
      ),
    ],
  },
  {
    id: 'meadowFlowers',
    labelKey: 'stamp.meadowFlowers',
    allowHorizontalFlip: true,
    allowVerticalFlip: false,
    jitter: 2,
    variants: [
      pixelArt(
        ['..w....', '.wyw...', '..w....', '..G..L.', 'L.G.L..', '.GGG...', '..d....'],
        meadowFlowersPalette,
      ),
      pixelArt(
        ['....p..', '...pyp.', '....p..', 'L...G.L', '.G.LG.G', '..GGG..', '...d...'],
        meadowFlowersPalette,
      ),
      pixelArt(
        ['.......', '.y...w.', '.G...G.', '.G.L.G.', '..GGG..', '..GdG..', '...d...'],
        meadowFlowersPalette,
      ),
    ],
  },
  {
    id: 'dryGrass',
    labelKey: 'stamp.dryGrass',
    allowHorizontalFlip: true,
    allowVerticalFlip: false,
    jitter: 2,
    variants: [
      pixelArt(
        [
          '...l.....',
          '...y..l..',
          '.l.y..y..',
          '.y.o.yo.l',
          '.o.yoo..y',
          'l.oyo.oyo',
          'yoyoyooo.',
          '.ooboobo.',
          '..bbbbb..',
        ],
        dryGrassPalette,
      ),
      pixelArt(
        [
          '....l....',
          '..l.y.l..',
          '..y.o.y..',
          'l.o.y.o.l',
          'y.oyoyo.y',
          '.oyoyoyo.',
          '.obooobo.',
          '..bbbbb..',
        ],
        dryGrassPalette,
      ),
    ],
  },
  {
    id: 'grassTangle',
    labelKey: 'stamp.grassTangle',
    allowHorizontalFlip: true,
    allowVerticalFlip: false,
    jitter: 2,
    variants: [
      pixelArt(['d.....d.', 'd..d..d.', 'dd.d.dL.', '.dLd.d..', '..dLd...', '...d....'], grassTanglePalette),
      pixelArt(['...L....', '.d.L..d.', '.dd.d.d.', '..dL.dL.', '..d..d..'], grassTanglePalette),
      pixelArt(['L.......', '.d...d..', '.dLd.dLd', '..d.dd..', '...d....'], grassTanglePalette),
    ],
  },
  {
    id: 'grassBlocks',
    labelKey: 'stamp.grassBlocks',
    allowHorizontalFlip: true,
    allowVerticalFlip: false,
    jitter: 2,
    variants: [
      pixelArt(['.abca.', 'acbbca', 'bbacab', 'cabbac', 'abcaab', '.bcab.'], grassBlocksPalette),
      pixelArt(['..cb..', '.abcca', 'cbaabb', 'bacbca', 'abbca.', '..ab..'], grassBlocksPalette),
      pixelArt(['.cca..', 'abacbb', 'bcaabc', 'cbbaca', '.acbb.', '..ba..'], grassBlocksPalette),
    ],
  },
  {
    id: 'lawn',
    labelKey: 'stamp.lawn',
    allowHorizontalFlip: true,
    allowVerticalFlip: false,
    jitter: 2,
    variants: [
      pixelArt(['.bbcc...', 'bccbbcd.', 'abbbccbb', '.aabbcb.', '..aab...'], lawnPalette),
      pixelArt(['...ccd..', '.bcbbcc.', 'bbaabbcb', '.bbccbba', '...bba..'], lawnPalette),
      pixelArt(['..aa....', '.abba.c.', 'abbcbccd', 'bbccbbc.', '.bbab...'], lawnPalette),
    ],
  },
  {
    id: 'windGrass',
    labelKey: 'stamp.windGrass',
    allowHorizontalFlip: false,
    allowVerticalFlip: false,
    jitter: 2,
    variants: [
      pixelArt(['......l', '.....l.', '..l.lm.', '.lm.l..', 'lm.lm..', 'm..m...'], windGrassPalette),
      pixelArt(['l....l.', '.l..lm.', '.ml.l..', '..lm...', '..m....'], windGrassPalette),
      pixelArt(['...l...', '..lm.l.', '.lm.lm.', 'lm.lm..', 'm..m...', '.m.....'], windGrassPalette),
    ],
  },
  {
    id: 'grassEdge',
    labelKey: 'stamp.grassEdge',
    allowHorizontalFlip: true,
    allowVerticalFlip: false,
    jitter: 0,
    variants: [
      pixelArt(
        [
          'LLLLLLLLLLLL',
          'LLgLLLLgLLLL',
          'gdgLgLgdgLgd',
          'bddgdgdbdgdb',
          'bbbdbdbbbdbb',
          'btbbbbbbbbtb',
          'bbbbbtbbbbbb',
        ],
        grassEdgePalette,
      ),
      pixelArt(
        [
          'LLLLLLLLLLLL',
          'LLLLgLLLLLgL',
          'LgLdgLgLLgdg',
          'gdgbdgdLgdbd',
          'dbdbbdbbdbbb',
          'bbbbbbbbbtbb',
          'bttbbbbbbbbb',
        ],
        grassEdgePalette,
      ),
    ],
  },
];

export function getNatureStampPreset(id: NatureStampId): NatureStampPreset | undefined {
  return NATURE_STAMP_PRESETS.find((preset) => preset.id === id);
}
