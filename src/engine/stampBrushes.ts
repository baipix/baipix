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
  | 'grassEdge'
  | 'outlinedTufts'
  | 'greenLeaves'
  | 'autumnLeaves'
  | 'mapleLeaves'
  | 'ivy'
  | 'ferns'
  | 'fallenLeaves'
  | 'outlinedLeaves'
  | 'sprouts'
  | 'smallLeaves'
  | 'clovers'
  | 'dayClouds'
  | 'duskClouds'
  | 'outlinedClouds'
  | 'flatClouds'
  | 'cuteClouds'
  | 'smallClouds'
  | 'softStones'
  | 'outlinedStones'
  | 'grayStones'
  | 'darkPebbles'
  | 'grassyRocks';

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

const outlinedTuftsPalette = {
  k: pack(18, 61, 24),
  d: pack(31, 138, 31),
  G: pack(63, 196, 63),
  L: pack(142, 224, 90),
};

const greenLeavesPalette = {
  o: pack(43, 94, 46),
  g: pack(76, 154, 58),
  G: pack(124, 196, 74),
  L: pack(189, 230, 109),
  s: pack(122, 90, 51),
};

const orangeLeafPalette = {
  o: pack(122, 59, 30),
  g: pack(217, 117, 43),
  G: pack(240, 160, 75),
  L: pack(247, 208, 122),
  s: pack(107, 74, 43),
};

const redLeafPalette = {
  o: pack(94, 31, 28),
  g: pack(184, 68, 47),
  G: pack(217, 99, 74),
  L: pack(240, 160, 122),
  s: pack(107, 74, 43),
};

const yellowLeafPalette = {
  o: pack(122, 90, 30),
  g: pack(217, 169, 43),
  G: pack(240, 204, 75),
  L: pack(250, 234, 160),
  s: pack(107, 74, 43),
};

const ivyPalette = {
  o: pack(31, 74, 42),
  g: pack(47, 122, 58),
  G: pack(79, 166, 74),
  L: pack(143, 208, 106),
  s: pack(90, 74, 42),
};

const fernsPalette = {
  g: pack(47, 122, 58),
  G: pack(90, 175, 69),
  L: pack(154, 214, 94),
};

const fallenLeavesPalette = {
  o: pack(217, 117, 43),
  O: pack(240, 160, 75),
  y: pack(232, 197, 71),
  Y: pack(247, 224, 138),
  r: pack(184, 68, 47),
  R: pack(217, 99, 74),
  b: pack(138, 90, 43),
};

const outlinedLeavesPalette = {
  k: pack(26, 42, 31),
  t: pack(31, 111, 106),
  g: pack(58, 154, 58),
  G: pack(79, 184, 74),
  L: pack(143, 220, 110),
};

const sproutsPalette = {
  k: pack(26, 42, 31),
  t: pack(31, 111, 106),
  g: pack(58, 154, 58),
  G: pack(79, 184, 74),
  L: pack(143, 220, 110),
  b: pack(107, 61, 30),
  B: pack(138, 90, 43),
};

const smallGreenLeafPalette = {
  d: pack(47, 138, 74),
  G: pack(92, 196, 106),
  L: pack(166, 227, 154),
};

const smallOrangeLeafPalette = {
  o: pack(200, 102, 42),
  O: pack(224, 138, 58),
};

const smallRedLeafPalette = {
  r: pack(168, 48, 43),
  R: pack(217, 74, 58),
};

const cloversPalette = {
  k: pack(30, 74, 58),
  d: pack(63, 154, 58),
  g: pack(92, 196, 74),
  G: pack(127, 214, 85),
  L: pack(196, 238, 122),
  s: pack(63, 154, 58),
};

const dayCloudsPalette = {
  w: pack(255, 255, 255),
  s: pack(214, 236, 255),
  b: pack(169, 212, 245),
  B: pack(140, 194, 238),
};

const duskCloudsPalette = {
  w: pack(207, 200, 242),
  s: pack(170, 160, 226),
  b: pack(140, 130, 204),
  B: pack(122, 112, 189),
};

const outlinedCloudsPalette = {
  k: pack(26, 28, 44),
  w: pack(255, 255, 255),
  s: pack(223, 227, 247),
  b: pack(170, 179, 230),
  p: pack(125, 115, 201),
};

const flatCloudsPalette = {
  w: pack(242, 250, 255),
  s: pack(214, 236, 250),
  b: pack(180, 220, 242),
};

const cuteCloudsPalette = {
  k: pack(148, 128, 200),
  w: pack(255, 255, 255),
  p: pack(245, 220, 234),
  P: pack(233, 191, 224),
};

const smallCloudsPalette = {
  w: pack(255, 255, 255),
  s: pack(214, 236, 255),
  b: pack(169, 212, 245),
  B: pack(140, 194, 238),
};

const softStonesPalette = {
  h: pack(228, 231, 243),
  l: pack(188, 192, 216),
  m: pack(160, 164, 194),
  d: pack(129, 134, 166),
  D: pack(104, 108, 140),
};

const outlinedStonesPalette = {
  k: pack(20, 20, 20),
  h: pack(200, 200, 200),
  l: pack(171, 171, 171),
  m: pack(142, 142, 142),
  d: pack(112, 112, 112),
};

const grayStonesPalette = {
  h: pack(210, 210, 210),
  l: pack(170, 170, 170),
  m: pack(144, 144, 144),
  d: pack(114, 114, 114),
  D: pack(90, 90, 90),
};

const darkPebblesPalette = {
  k: pack(12, 12, 12),
  h: pack(142, 142, 142),
  l: pack(119, 119, 119),
  m: pack(93, 93, 93),
  d: pack(69, 69, 69),
  D: pack(46, 46, 46),
};

const grassyRocksPalette = {
  k: pack(42, 40, 64),
  h: pack(198, 201, 222),
  l: pack(158, 161, 192),
  m: pack(126, 129, 163),
  d: pack(93, 95, 126),
  g: pack(47, 138, 58),
  G: pack(92, 196, 90),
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
  {
    id: 'outlinedTufts',
    labelKey: 'stamp.outlinedTufts',
    allowHorizontalFlip: true,
    allowVerticalFlip: false,
    jitter: 2,
    variants: [
      pixelArt(
        [
          '.....kk......',
          '....kLGk.....',
          '....kLGk..kk.',
          '.kk.kLGdk.kGk',
          'kLGkkLGdkkGdk',
          'kLGdkLGdkGGdk',
          '.kLGkLGdkGdk.',
          '.kLGdLGdGGdk.',
          '..kLGLGdGdk..',
          '.kLGGLGGdddk.',
          'kLGGGGGGddddk',
          '.kkkkkkkkkkk.',
        ],
        outlinedTuftsPalette,
      ),
      pixelArt(
        [
          '....kk....',
          '...kLGk.kk',
          'kk.kLGdkGk',
          'kGkkLGdkdk',
          'kLGkLGdGdk',
          '.kLGLGGdk.',
          '.kLGGGddk.',
          'kLGGGGdddk',
          '.kkkkkkkk.',
        ],
        outlinedTuftsPalette,
      ),
      pixelArt(
        [
          '....kk....kk...',
          '...kLGk..kGdk..',
          'kk.kLGdk.kGdk.k',
          'kGk.kLGdkGdkkGk',
          'kLGkkLGdkGdkGdk',
          '.kLGkLGdGGdGdk.',
          '.kLGdLGGGdGdk..',
          'kLGGGLGGGddddk.',
          '.kkkkkkkkkkkk..',
        ],
        outlinedTuftsPalette,
      ),
    ],
  },
  {
    id: 'greenLeaves',
    labelKey: 'stamp.greenLeaves',
    allowHorizontalFlip: true,
    allowVerticalFlip: true,
    jitter: 2,
    variants: [
      pixelArt(
        [
          '.......o.',
          '.....ooLo',
          '....oGLGo',
          '...oGGLgo',
          '..oGGLgo.',
          '.oGGLgo..',
          '.oGLgo...',
          'osLoo....',
          's.o......',
        ],
        greenLeavesPalette,
      ),
      pixelArt(
        [
          '....o....',
          '...oLo...',
          '..oGLGo..',
          '..oGLgo..',
          '.oGGLgGo.',
          '.oGGLggo.',
          '..oGLgo..',
          '...oso...',
          '....s....',
        ],
        greenLeavesPalette,
      ),
      pixelArt(
        [
          '.........',
          '..ooo....',
          '.oLGGo...',
          '.oGLGGo..',
          '.oGGLGgo.',
          '..oGGLgo.',
          '...oggLo.',
          '....oo.s.',
          '........s',
        ],
        greenLeavesPalette,
      ),
    ],
  },
  {
    id: 'autumnLeaves',
    labelKey: 'stamp.autumnLeaves',
    allowHorizontalFlip: true,
    allowVerticalFlip: true,
    jitter: 2,
    variants: [
      pixelArt(
        [
          '.......o.',
          '.....ooLo',
          '....oGLGo',
          '...oGGLgo',
          '..oGGLgo.',
          '.oGGLgo..',
          '.oGLgo...',
          'osLoo....',
          's.o......',
        ],
        orangeLeafPalette,
      ),
      pixelArt(
        [
          '....o....',
          '...oLo...',
          '..oGLGo..',
          '..oGLgo..',
          '.oGGLgGo.',
          '.oGGLggo.',
          '..oGLgo..',
          '...oso...',
          '....s....',
        ],
        redLeafPalette,
      ),
      pixelArt(
        [
          '.........',
          '..ooo....',
          '.oLGGo...',
          '.oGLGGo..',
          '.oGGLGgo.',
          '..oGGLgo.',
          '...oggLo.',
          '....oo.s.',
          '........s',
        ],
        yellowLeafPalette,
      ),
    ],
  },
  {
    id: 'mapleLeaves',
    labelKey: 'stamp.mapleLeaves',
    allowHorizontalFlip: true,
    allowVerticalFlip: true,
    jitter: 2,
    variants: [
      pixelArt(
        [
          '....o....',
          '...oGo...',
          '.o.oGo.o.',
          'oGooGooGo',
          '.oGGLGGo.',
          'oGGGLGGgo',
          '.oogLgoo.',
          '...oso...',
          '....s....',
        ],
        redLeafPalette,
      ),
      pixelArt(
        [
          '...o.o...',
          '..oGoGo..',
          'o.oGLGo.o',
          'oGoGLGoGo',
          '.oGGLGGo.',
          '..oGLgo..',
          '...oso...',
          '....s....',
          '....s....',
        ],
        orangeLeafPalette,
      ),
      pixelArt(
        [
          '....o....',
          '...oGo...',
          '.o.oGo.o.',
          'oGooGooGo',
          '.oGGLGGo.',
          'oGGGLGGgo',
          '.oogLgoo.',
          '...oso...',
          '....s....',
        ],
        yellowLeafPalette,
      ),
    ],
  },
  {
    id: 'ivy',
    labelKey: 'stamp.ivy',
    allowHorizontalFlip: true,
    allowVerticalFlip: true,
    jitter: 2,
    variants: [
      pixelArt(
        [
          '..o.o......',
          '.oGoGo.....',
          'oGGLGGo....',
          'oGGLGgo.o.o',
          '.oGLgo.oGoG',
          '..oso.oGGLG',
          '...s..oGGLg',
          '....s..oGLg',
          '.....ss.os.',
        ],
        ivyPalette,
      ),
      pixelArt(
        [
          '.o.o....',
          'oGoGo...',
          'oGLGgo..',
          '.oLgo...',
          '..s.o.o.',
          '..soGoGo',
          '...oGLGg',
          '....oLgo',
          '.....s..',
        ],
        ivyPalette,
      ),
    ],
  },
  {
    id: 'ferns',
    labelKey: 'stamp.ferns',
    allowHorizontalFlip: true,
    allowVerticalFlip: false,
    jitter: 2,
    variants: [
      pixelArt(
        [
          '...L...',
          '..LgL..',
          '.L.g.L.',
          'LG.g.GL',
          '.GGgGG.',
          'L..g..L',
          'GG.g.GG',
          '.GGgGG.',
          'G..g..G',
          '.G.g.G.',
          '...g...',
        ],
        fernsPalette,
      ),
      pixelArt(
        [
          '......L.',
          '....LGL.',
          '..L.Gg.L',
          'LGG.g.GG',
          '.GGgGG..',
          'L.g...L.',
          'GGg.GGG.',
          '.g.GG...',
          'g.......',
        ],
        fernsPalette,
      ),
    ],
  },
  {
    id: 'fallenLeaves',
    labelKey: 'stamp.fallenLeaves',
    allowHorizontalFlip: true,
    allowVerticalFlip: true,
    jitter: 2,
    variants: [
      pixelArt(['..oo...', '.oOo.y.', '..o.yYy', 'r...yy.', 'rR.r...', '.rrR...'], fallenLeavesPalette),
      pixelArt(['.yy..r.', 'yYy.rR.', '.y..r..', '...oo..', '..oOOo.', '...oo..'], fallenLeavesPalette),
      pixelArt(['R......', 'rRr.oO.', '.r.oOo.', '..b..o.', 'yy...b.', 'yYy....'], fallenLeavesPalette),
    ],
  },
  {
    id: 'outlinedLeaves',
    labelKey: 'stamp.outlinedLeaves',
    allowHorizontalFlip: true,
    allowVerticalFlip: false,
    jitter: 2,
    variants: [
      pixelArt(
        [
          '........kkk.',
          '......kkGGGk',
          '....kkGGLGgk',
          '...kGGGLGGgk',
          '..kGGLLGGgtk',
          '.kGGLGGGgtk.',
          '.kGLGGgttk..',
          'kLLgkkkkk...',
          'kgk.........',
        ],
        outlinedLeavesPalette,
      ),
      pixelArt(
        [
          '..........kk.',
          '........kkGGk',
          'kkk....kGGLGk',
          'kGGk..kGGLGgk',
          'kGLGk.kGLGGgk',
          '.kGLGkkGLGgtk',
          '.kgGLGkLGgtk.',
          '..ktgGLGgtk..',
          '...kttgGtk...',
          '....kkkkk....',
        ],
        outlinedLeavesPalette,
      ),
      pixelArt(
        [
          '.....kkk.....',
          '....kGLGk....',
          '...kGGLGgk...',
          '...kGGLGgk...',
          '...kGGLGgk...',
          '...ktGLGtk...',
          'kkk.ktLtk.kkk',
          'kGLkk.L.kkLgk',
          'ktGLGkLkGLgtk',
          '.kttgGLGgttk.',
          '..kkk.L.kkk..',
          '......L......',
          '......k......',
        ],
        outlinedLeavesPalette,
      ),
    ],
  },
  {
    id: 'sprouts',
    labelKey: 'stamp.sprouts',
    allowHorizontalFlip: true,
    allowVerticalFlip: false,
    jitter: 1,
    variants: [
      pixelArt(
        [
          '..kk...kk..',
          '.kGLk.kLGk.',
          'kGLGGkGGLGk',
          '.kkkGgGkkk.',
          '....kgk....',
          '..kkkgkkk..',
          '.kbbbbbbbk.',
          'kbBbbbbBbbk',
          'kkkkkkkkkkk',
        ],
        sproutsPalette,
      ),
      pixelArt(
        [
          'kkk.....kkk',
          'kGGk...kGGk',
          'kLGGk.kGGLk',
          'ktLGGkGGLtk',
          '.ktLGgGLtk.',
          '..kttgttk..',
          '...kkgkk...',
          '.....g.....',
          '.....g.....',
          '.....k.....',
        ],
        outlinedLeavesPalette,
      ),
    ],
  },
  {
    id: 'smallLeaves',
    labelKey: 'stamp.smallLeaves',
    allowHorizontalFlip: true,
    allowVerticalFlip: true,
    jitter: 2,
    variants: [
      pixelArt(
        ['...G...', '..GLG..', '.GGLGG.', '.GGLGd.', '.GGLdd.', '..GLd..', '...L...'],
        smallGreenLeafPalette,
      ),
      pixelArt(
        ['.GG.GG.', 'GGGdGGG', 'GGdLdGG', '.dLLLd.', 'GGdLdGG', 'GGGdGGG', '.GG.GG.'],
        smallGreenLeafPalette,
      ),
      pixelArt(
        ['..dGd..', '.dGLGd.', 'd..L..d', 'ddGLGdd', 'd..L..d', '.dGLGd.', '...L...'],
        smallGreenLeafPalette,
      ),
      pixelArt(
        ['...O...', 'O.OOO.O', 'OOOoOOO', '.OOoOO.', 'OOOoOOO', '..OoO..', '...o...'],
        smallOrangeLeafPalette,
      ),
      pixelArt(['...R...', 'R.RRR.R', 'RRRrRRR', '.RRrRR.', '..RrR..', '...r...'], smallRedLeafPalette),
      pixelArt(['...GGL', '..GGLG', '.GGLGd', 'GGLGdd', 'GLddd.', 'L.....'], smallGreenLeafPalette),
    ],
  },
  {
    id: 'clovers',
    labelKey: 'stamp.clovers',
    allowHorizontalFlip: true,
    allowVerticalFlip: false,
    jitter: 2,
    variants: [
      pixelArt(
        [
          '...kk...kk...',
          '..kLLk.kLLk..',
          '.kkLGLkLGdkk.',
          'kLLggdkLGgLLk',
          'kLGggdkLGgGdk',
          '.kLdddkLdddk.',
          '..kkkk.kkkk..',
          '.kLLLLkLLLLk.',
          'kLGGGdkLGGGLk',
          'kLdggdkLGgddk',
          '.kkLGdkLGdkk.',
          '..kLdk.kLdk..',
          '...kk...kk...',
        ],
        cloversPalette,
      ),
      pixelArt(
        [
          '...kk...kk......',
          '..kLLk.kLLk.....',
          '.kkLGLkLGdkk....',
          'kLLggdkLGgLLk...',
          'kLGggdkLGgGdk...',
          '.kLdddkLdddk....',
          '..kkkk.kkkk.....',
          '.kLLLLkLLLLk....',
          'kLGGGdkLGGGLk...',
          'kLdggdkLGgddk...',
          '.kkLGdkLGdkk....',
          '..kLdk.kLdk.k...',
          '...kk...kk.ksk..',
          '............ksk.',
          '.............ksk',
          '..............k.',
        ],
        cloversPalette,
      ),
      pixelArt(
        [
          '..kk.kk..',
          '.kLLkLLk.',
          'kLGdkLGLk',
          'kLddkLddk',
          '.kkk.kkk.',
          'kLLLkLLLk',
          'kLGdkLGdk',
          '.kLdkLdk.',
          '..kk.kk..',
        ],
        cloversPalette,
      ),
      pixelArt(
        [
          '..kk.kk....',
          '.kLLkLLk...',
          'kLGdkLGLk..',
          'kLddkLddk..',
          '.kkk.kkk...',
          'kLLLkLLLk..',
          'kLGdkLGdk..',
          '.kLdkLdkk..',
          '..kk.kkksk.',
          '........ksk',
          '.........k.',
        ],
        cloversPalette,
      ),
    ],
  },
  {
    id: 'dayClouds',
    labelKey: 'stamp.dayClouds',
    allowHorizontalFlip: true,
    allowVerticalFlip: false,
    jitter: 2,
    variants: [
      pixelArt(
        [
          '............................',
          '...........www..............',
          '.........wwwssww............',
          '.........wwsssss.wwww.......',
          '........wssssssbwwwssw......',
          '.....wwwbssssssbwsssssw.....',
          '....wssswbssssswsssssbbw....',
          '...wssssswbsssssssssbwwsww..',
          '...sssssssbbbbbbssssbwssss..',
          '.wwssssssssbbbssbbbbbsssssw.',
          '.BBBBBBBBBBBBBBBBBBBBBBBBBB.',
        ],
        dayCloudsPalette,
      ),
      pixelArt(
        [
          '............www...........',
          '..........wwwwsww.........',
          '.........wwwwssssw........',
          '.........wwsssssss........',
          '........wsssssssssw.......',
          '........bsssssssssbwww....',
          '....wwwwwbsssssssbwwssw...',
          '...wwsssswbsssssbwsssssw..',
          '...wssssssssssssssssssss..',
          '...sssssssbbbbbbbsssssss..',
          '..wssssssssbbbbbssbbbbbs..',
          '..BBBBBBBBBBBBBBBBBBBBBB..',
        ],
        dayCloudsPalette,
      ),
      pixelArt(
        [
          '....................',
          '........wwwww.......',
          '.......wwssssw......',
          '....wwwbsssssbwww...',
          '...wwsswbsssbwwssw..',
          '...sssssssssssssss..',
          '.wwsssssbbbbbsssssw.',
          '.BBBBBBBBBBBBBBBBBB.',
        ],
        dayCloudsPalette,
      ),
      pixelArt(
        [
          '......................................',
          '....................wwwww.............',
          '...................wwssssw.ww.........',
          '................wwwbsssssbwwsw........',
          '...............wssswbsssbwssssw.......',
          '..............wssssswbssssssssbwww....',
          '..............sssssssssssssssbwsssw...',
          '..........ssssssssssbbbbbbbbbbsssss...',
          '...sssssssssssBBBBBBBBBBBBBBBBBBBBB...',
        ],
        dayCloudsPalette,
      ),
      pixelArt(
        [
          '.......................',
          '..........wwww.........',
          '.........wwwssw........',
          '........wwsssssw.......',
          '........wsssssss.......',
          '........ssssssss.......',
          '........ssssssbb.......',
          '.......wbbsssbwwwww....',
          '.....wwwwwbbbwwwsssw...',
          '....wwsssswbwwwsssssw..',
          '...wwssssssbbssssssss..',
          '...ssssssbbwwbbssssss..',
          '...sssssbwwwswwbsssss..',
          '...sssssbwsssssbsssss..',
          '....sssssssssssbbbbb...',
          '..wwbbbbbssssssbbbbsw..',
          '..ssssbbbssssssssssss..',
          '..BBBBBBBBBBBBBBBBBBB..',
        ],
        dayCloudsPalette,
      ),
      pixelArt(
        [
          '..............................',
          '.........................ww...',
          '..........wwww..........wwsw..',
          '.........wwsssw........wssssw.',
          '........wwsssssw.......ssssss.',
          '.....wwwbssssssbwww.....ssss..',
          '....wwsswbssssbwsssw.....bb...',
          '...wssssswbssswsssssw.........',
          '...sssssssbbbbbsssss..........',
          '...sssssssbbbbssssss..........',
          '...BBBBBBBBBBBBBBBBB..........',
        ],
        dayCloudsPalette,
      ),
      pixelArt(
        [
          '..............................',
          '....................wwwww.....',
          '...................wwwwssw....',
          '................w.bwwsssssw...',
          '..............wwwwwbsssssss...',
          '.............wwsssswbssssssw..',
          '..........ww.wssssssbsssssss..',
          '.........wwswbsssssswssssss...',
          '........wsssswbssssssssssss...',
          '....wwwwbsssssssssssbbbbbb....',
          '....ssssbsssssbbbbb.bbbbb.....',
          '..wwsssssbbbbsssbsswssssswww..',
          '..BBBBBBBBBBBBBBBBBBBBBBBBBB..',
        ],
        dayCloudsPalette,
      ),
    ],
  },
  {
    id: 'duskClouds',
    labelKey: 'stamp.duskClouds',
    allowHorizontalFlip: true,
    allowVerticalFlip: false,
    jitter: 2,
    variants: [
      pixelArt(
        [
          '............................',
          '...........wsw..............',
          '.........swswsws............',
          '.........wswssss.wsws.......',
          '........wssssssbwswsss......',
          '.....wswbssssssbswsssss.....',
          '....wssswbssbssswssssbbs....',
          '...wssssswbbssbsssssbwswsw..',
          '...sssssssbbbbbbbssbbsssss..',
          '.wsbssbssbsbbbsbbbbbbbssbss.',
          '.BBBBBBBBBBBBBBBBBBBBBBBBBB.',
        ],
        duskCloudsPalette,
      ),
      pixelArt(
        [
          '............wsw...........',
          '..........swswsws.........',
          '.........swswsssss........',
          '.........wswssssss........',
          '........wswsssssssw.......',
          '........bsssssssssbwsw....',
          '....wswswbsssssssbwswsw...',
          '...wswssswbbssbsbwsssssw..',
          '...sssssssbssbssbsssssss..',
          '...sssssssbbbbbbbsbssbss..',
          '..wssbssbssbbbbbsbbbbbbb..',
          '..BBBBBBBBBBBBBBBBBBBBBB..',
        ],
        duskCloudsPalette,
      ),
      pixelArt(
        [
          '....................',
          '........swsws.......',
          '.......swsssss......',
          '....swsbsssssbsws...',
          '...swsssbsssbswsss..',
          '...wssssssbsswssss..',
          '.swbssbsbbbbbssbssw.',
          '.BBBBBBBBBBBBBBBBBB.',
        ],
        duskCloudsPalette,
      ),
      pixelArt(
        [
          '......................................',
          '....................swsws.............',
          '...................swsssss.sw.........',
          '................swsbsssssbswsw........',
          '...............swsssbsssbswsssw.......',
          '..............swsssssbbsswssssbwsw....',
          '..............sssssssbssbssbsbwsssw...',
          '..........ssssbssbssbbbbbbbbbbssbss...',
          '...sssssssssssBBBBBBBBBBBBBBBBBBBBB...',
        ],
        duskCloudsPalette,
      ),
      pixelArt(
        [
          '.......................',
          '..........swsw.........',
          '.........swswsw........',
          '........swswsssw.......',
          '........wsssssss.......',
          '........ssssssss.......',
          '........sbssbsbb.......',
          '.......wbbsbsbswsws....',
          '.....swswsbbbswswsss...',
          '....swswsssbswswsssss..',
          '...swssssssbbssssssss..',
          '...wsssssbbwsbbssssss..',
          '...sssssbswswswbssbss..',
          '...ssbssbwsssssbsbssb..',
          '....bssbsssssssbbbbb...',
          '..swbbbbbbssbssbbbbss..',
          '..bssbbbbssbssbssbssb..',
          '..BBBBBBBBBBBBBBBBBBB..',
        ],
        duskCloudsPalette,
      ),
      pixelArt(
        [
          '..............................',
          '.........................ws...',
          '..........wsws..........wsss..',
          '.........wswsss........wsssss.',
          '........wswsssss.......ssssss.',
          '.....wswbssssssbsws.....sbss..',
          '....wssswbssssbswsss.....bb...',
          '...wssssswbbssswsssss.........',
          '...sssssssbbbbbsssss..........',
          '...bssbssbbbbbsbssbs..........',
          '...BBBBBBBBBBBBBBBBB..........',
        ],
        duskCloudsPalette,
      ),
      pixelArt(
        [
          '..............................',
          '....................swsws.....',
          '...................swswsss....',
          '................s.bwswsssss...',
          '..............wswswbwssssss...',
          '.............wswssswbssssssw..',
          '..........ws.swsssssbsssssss..',
          '.........wsssbsssssssssbssb...',
          '........wsssssbsbssbssbssbs...',
          '....swswbssssssbssbsbbbbbb....',
          '....wsssbssbssbbbbb.bbbbb.....',
          '..swbssbsbbbbbssbsswssbsswsw..',
          '..BBBBBBBBBBBBBBBBBBBBBBBBBB..',
        ],
        duskCloudsPalette,
      ),
    ],
  },
  {
    id: 'outlinedClouds',
    labelKey: 'stamp.outlinedClouds',
    allowHorizontalFlip: true,
    allowVerticalFlip: false,
    jitter: 2,
    variants: [
      pixelArt(
        [
          '...........kkk..............',
          '.........kkwwwkk............',
          '........kwwwwwwwkkkkk.......',
          '........kwwwwwwwkwwwwk......',
          '.....kkkwwwwwwwpwwwwwwk.....',
          '....kwwwpwwwwwwpwwwwwwwk....',
          '...kwwwwwpssssswwwwwwppwkk..',
          '..kwwwwwwwpssssssssspwwwwwk.',
          '.kkwwwwwwwbbbbbbsssspwwwwwk.',
          'kssssssssssbbbssbbbbbssssssk',
          'kbbbbbbbbbbbbbbbbbbbbbbbbbbk',
          '.kkkkkkkkkkkkkkkkkkkkkkkkkk.',
        ],
        outlinedCloudsPalette,
      ),
      pixelArt(
        [
          '..........kkwwwkk.........',
          '.........kwwwwwwwk........',
          '........kwwwwwwwwwk.......',
          '........kwwwwwwwwwk.......',
          '.......kwwwwwwwwwwwkkk....',
          '....kkkkpwwwwwwwwwpwwwk...',
          '...kwwwwwpwwwwwwwpwwwwwk..',
          '..kwwwwwwwpssssspwwwwwwwk.',
          '..kwwwwwwwssssssswwwwwwwk.',
          '..kwwwwwwwbbbbbbbsssssssk.',
          '.ksssssssssbbbbbssssssssk.',
          '.kbbbbbbbbbbbbbbbbbbbbbbk.',
          '..kkkkkkkkkkkkkkkkkkkkkk..',
        ],
        outlinedCloudsPalette,
      ),
      pixelArt(
        [
          '........kkkkk.......',
          '.......kwwwwwk......',
          '....kkkwwwwwwwkkk...',
          '...kwwwpwwwwwpwwwk..',
          '..kwwwwwpwwwpwwwwwk.',
          '.kkwwwwwssssswwwwwk.',
          'ksssssssbbbbbssssssk',
          'kbbbbbbbbbbbbbbbbbbk',
          '.kkkkkkkkkkkkkkkkkk.',
        ],
        outlinedCloudsPalette,
      ),
      pixelArt(
        [
          '....................kkkkk.............',
          '...................kwwwwwk.kk.........',
          '................kkkwwwwwwwkwwk........',
          '...............kwwwpwwwwwpwwwwk.......',
          '..............kwwwwwpwwwpwwwwwwkkk....',
          '.............kwwwwwwwpssswwwwwpwwwk...',
          '..........kkkkwwwwwwwsssssssspwwwwwk..',
          '...kkkkkkkssssssssssbbbbbssssssssssk..',
          '..ksssssssssssbbbbbbbbbbbbbbbbbbbbbk..',
          '...kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk...',
        ],
        outlinedCloudsPalette,
      ),
      pixelArt(
        [
          '..........kkkk.........',
          '.........kwwwwk........',
          '........kwwwwwwk.......',
          '.......kwwwwwwwwk......',
          '.......kwwwwwwwwk......',
          '.......kwwwwwwwwk......',
          '.......kssssssppkkk....',
          '.....kkwppssspwwwwwk...',
          '....kwwwwwpbpwwwwwwwk..',
          '...kwwwwwwwpwwwwwwwwwk.',
          '..kwwwwwwwwppwwwwwwwwk.',
          '..kwwwwwwppwwppwwwwwwk.',
          '..kwwwwwpwwwwwwpsssssk.',
          '..kssssspwwwwwwpsssssk.',
          '..kkssssswwwwwwbbbbbk..',
          '.kssbbbbbssssssbbbbssk.',
          '.kssssbbbssssssssssssk.',
          '.kbbbbbbbbbbbbbbbbbbbk.',
          '..kkkkkkkkkkkkkkkkkkk..',
        ],
        outlinedCloudsPalette,
      ),
      pixelArt(
        [
          '.........................kk...',
          '..........kkkk..........kwwk..',
          '.........kwwwwk........kwwwwk.',
          '........kwwwwwwk......kwwwwwwk',
          '.....kkkwwwwwwwwkkk...kwwwwwwk',
          '....kwwwpwwwwwwpwwwk...kssssk.',
          '...kwwwwwpwwwwpwwwwwk...kbbk..',
          '..kwwwwwwwpssswwwwwwwk...kk...',
          '..ksssssssssssssssssk.........',
          '..ksssssssbbbbssssssk.........',
          '..kbbbbbbbbbbbbbbbbbk.........',
          '...kkkkkkkkkkkkkkkkk..........',
        ],
        outlinedCloudsPalette,
      ),
      pixelArt(
        [
          '....................kkkkk.....',
          '...................kwwwwwk....',
          '................k.kwwwwwwwk...',
          '..............kkwkpwwwwwwwwk..',
          '.............kwwwwwpwwwwwwwk..',
          '..........kkkwwwwwwwpwwwwwwwk.',
          '.........kwwkwwwwwwwpwwwwwwwk.',
          '........kwwwwpwwwwwwwssssssk..',
          '....kkkkwwwwwwpssssssssssssk..',
          '...kwwwwpwwwwwssssssbbbbbbk...',
          '..kkwwwwpsssssbbbbbkbbbbbkkk..',
          '.ksssssssbbbbsssbsssssssssssk.',
          '.kbbbbbbbbbbbbbbbbbbbbbbbbbbk.',
          '..kkkkkkkkkkkkkkkkkkkkkkkkkk..',
        ],
        outlinedCloudsPalette,
      ),
    ],
  },
  {
    id: 'flatClouds',
    labelKey: 'stamp.flatClouds',
    allowHorizontalFlip: true,
    allowVerticalFlip: false,
    jitter: 2,
    variants: [
      pixelArt(
        [
          '............................',
          '...........www..............',
          '.........wwwwwww............',
          '.........wwwwwww.wwww.......',
          '........wwwwwwwswwwwww......',
          '.....wwwswwwwwwswwwwwww.....',
          '....wwwwwswwwwwwwwwwwssw....',
          '...wwwwwwwssssswwwwwswwwww..',
          '...wwwwwwwssssssssssswwwww..',
          '.bbbbbbbbbbbbbbbbbbbbbbbbbb.',
          '.bbbbbbbbbbbbbbbbbbbbbbbbbb.',
        ],
        flatCloudsPalette,
      ),
      pixelArt(
        [
          '............www...........',
          '..........wwwwwww.........',
          '.........wwwwwwwww........',
          '.........wwwwwwwww........',
          '........wwwwwwwwwww.......',
          '........swwwwwwwwwswww....',
          '....wwwwwswwwwwwwswwwww...',
          '...wwwwwwwssssssswwwwwww..',
          '...wwwwwwwssssssswwwwwww..',
          '...wwwwwwwssssssssssssss..',
          '..bbbbbbbbbbbbbbbbbbbbbb..',
          '..bbbbbbbbbbbbbbbbbbbbbb..',
        ],
        flatCloudsPalette,
      ),
      pixelArt(
        [
          '....................',
          '........wwwww.......',
          '.......wwwwwww......',
          '....wwwswwwwwswww...',
          '...wwwwwswwwswwwww..',
          '...wwwwwssssswwwww..',
          '.bbbbbbbbbbbbbbbbbb.',
          '.bbbbbbbbbbbbbbbbbb.',
        ],
        flatCloudsPalette,
      ),
      pixelArt(
        [
          '......................................',
          '....................wwwww.............',
          '...................wwwwwww.ww.........',
          '................wwwswwwwwswwww........',
          '...............wwwwwswwwswwwwww.......',
          '..............wwwwwwwsssswwwwwswww....',
          '..............wwwwwwwsssswwwwswwwww...',
          '..........ssssbbbbbbbbbbbbbbbbbbbbb...',
          '...sssssssssssbbbbbbbbbbbbbbbbbbbbb...',
        ],
        flatCloudsPalette,
      ),
      pixelArt(
        [
          '.......................',
          '..........wwww.........',
          '.........wwwwww........',
          '........wwwwwwww.......',
          '........wwwwwwww.......',
          '........wwwwwwww.......',
          '........wwwwwwss.......',
          '.......wsssssswwwww....',
          '.....wwwwwssswwwwwww...',
          '....wwwwwwwswwwwwwwww..',
          '...wwwwwwwwsswwwwwwww..',
          '...wwwwwwsswwsswwwwww..',
          '...wwwwwswwwwwwswwwww..',
          '...sssssswwwwwwssssss..',
          '....ssssswwwwwwsssss...',
          '..ssssssswwwwwwssssss..',
          '..bbbbbbbbbbbbbbbbbbb..',
          '..bbbbbbbbbbbbbbbbbbb..',
        ],
        flatCloudsPalette,
      ),
      pixelArt(
        [
          '..............................',
          '.........................ww...',
          '..........wwww..........wwww..',
          '.........wwwwww........wwwwww.',
          '........wwwwwwww.......wwwwww.',
          '.....wwwswwwwwwswww.....ssss..',
          '....wwwwwswwwwswwwww.....ss...',
          '...wwwwwwwsssswwwwwww.........',
          '...wwwwwwwssssswwwww..........',
          '...bbbbbbbbbbbbbbbbb..........',
          '...bbbbbbbbbbbbbbbbb..........',
        ],
        flatCloudsPalette,
      ),
      pixelArt(
        [
          '..............................',
          '....................wwwww.....',
          '...................wwwwwww....',
          '................w.swwwwwwww...',
          '..............wwwwwswwwwwww...',
          '.............wwwwwwwswwwwwww..',
          '..........ww.wwwwwwwswwwwwww..',
          '.........wwwwswwwwwwwssssss...',
          '........wwwwwwswwwwwsssssss...',
          '....wwwwswwwwwssssssssssss....',
          '....wwwwsssssssssss.sssss.....',
          '..bbbbbbbbbbbbbbbbbbbbbbbbbb..',
          '..bbbbbbbbbbbbbbbbbbbbbbbbbb..',
        ],
        flatCloudsPalette,
      ),
    ],
  },
  {
    id: 'cuteClouds',
    labelKey: 'stamp.cuteClouds',
    allowHorizontalFlip: true,
    allowVerticalFlip: false,
    jitter: 2,
    variants: [
      pixelArt(
        [
          '...........kkk..............',
          '.........kkwwwkk............',
          '........kwwwwwwwkkkkk.......',
          '........kwwwwwwwkwwwwk......',
          '.....kkkwwwwwwwkwwwwwwk.....',
          '....kwwwkwwwwwwkwwwwwwwk....',
          '...kwwwwwkwwwwwwwwwwwkkwkk..',
          '..kwwwwwwwkwwwwwwwwwkwwwwwk.',
          '.kkwwwwwwwppppppwwwwkwwwwwk.',
          'kwwwwwwwwwwpppwwpppppwwwwwwk',
          'kPPPPPPPPPPPPPPPPPPPPPPPPPPk',
          '.kkkkkkkkkkkkkkkkkkkkkkkkkk.',
        ],
        cuteCloudsPalette,
      ),
      pixelArt(
        [
          '..........kkwwwkk.........',
          '.........kwwwwwwwk........',
          '........kwwwwwwwwwk.......',
          '........kwwwwwwwwwk.......',
          '.......kwwwwwwwwwwwkkk....',
          '....kkkkkwwwwwwwwwkwwwk...',
          '...kwwwwwkwwwwwwwkwwwwwk..',
          '..kwwwwwwwkwwwwwkwwwwwwwk.',
          '..kwwwwwwwwwwwwwwwwwwwwwk.',
          '..kwwwwwwwpppppppwwwwwwwk.',
          '.kwwwwwwwwwpppppwwwwwwwwk.',
          '.kPPPPPPPPPPPPPPPPPPPPPPk.',
          '..kkkkkkkkkkkkkkkkkkkkkk..',
        ],
        cuteCloudsPalette,
      ),
      pixelArt(
        [
          '........kkkkk.......',
          '.......kwwwwwk......',
          '....kkkwwwwwwwkkk...',
          '...kwwwkwwwwwkwwwk..',
          '..kwwwwwkwwwkwwwwwk.',
          '.kkwwwwwwwwwwwwwwwk.',
          'kwwwwwwwwwwwwwwwwwwk',
          'kPPPPPPPPPPPPPPPPPPk',
          '.kkkkkkkkkkkkkkkkkk.',
        ],
        cuteCloudsPalette,
      ),
      pixelArt(
        [
          '....................kkkkk.............',
          '...................kwwwwwk.kk.........',
          '................kkkwwwwwwwkwwk........',
          '...............kwwwkwwwwwkwwwwk.......',
          '..............kwwwwwkwwwkwwwwwwkkk....',
          '.............kwwwwwwwkwwwwwwwwkwwwk...',
          '..........kkkkwwwwwwwwwwwwwwwkwwwwwk..',
          '...kkkkkkkwwwwwwwwwwpppppwwwwwwwwwwk..',
          '..kwwwwwwwwwwwPPPPPPPPPPPPPPPPPPPPPk..',
          '...kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk...',
        ],
        cuteCloudsPalette,
      ),
      pixelArt(
        [
          '..........kkkk.........',
          '.........kwwwwk........',
          '........kwwwwwwk.......',
          '.......kwwwwwwwwk......',
          '.......kwwwwwwwwk......',
          '.......kwwwwwwwwk......',
          '.......kwwwwwwkkkkk....',
          '.....kkwkkwwwkwwwwwk...',
          '....kwwwwwkpkwwwwwwwk..',
          '...kwwwwwwwkwwwwwwwwwk.',
          '..kwwwwwwwwkkwwwwwwwwk.',
          '..kwwwwwwkkwwkkwwwwwwk.',
          '..kwwwwwkwwwwwwkwwwwwk.',
          '..kwwwwwkwwwwwwkwwwwwk.',
          '..kkwwwwwwwwwwwpppppk..',
          '.kwwpppppwwwwwwppppwwk.',
          '.kwwwwpppwwwwwwwwwwwwk.',
          '.kPPPPPPPPPPPPPPPPPPPk.',
          '..kkkkkkkkkkkkkkkkkkk..',
        ],
        cuteCloudsPalette,
      ),
      pixelArt(
        [
          '.........................kk...',
          '..........kkkk..........kwwk..',
          '.........kwwwwk........kwwwwk.',
          '........kwwwwwwk......kwwwwwwk',
          '.....kkkwwwwwwwwkkk...kwwwwwwk',
          '....kwwwkwwwwwwkwwwk...kwwwwk.',
          '...kwwwwwkwwwwkwwwwwk...kppk..',
          '..kwwwwwwwkwwwwwwwwwwk...kk...',
          '..kwwwwwwwwwwwwwwwwwk.........',
          '..kwwwwwwwppppwwwwwwk.........',
          '..kPPPPPPPPPPPPPPPPPk.........',
          '...kkkkkkkkkkkkkkkkk..........',
        ],
        cuteCloudsPalette,
      ),
      pixelArt(
        [
          '....................kkkkk.....',
          '...................kwwwwwk....',
          '................k.kwwwwwwwk...',
          '..............kkwkkwwwwwwwwk..',
          '.............kwwwwwkwwwwwwwk..',
          '..........kkkwwwwwwwkwwwwwwwk.',
          '.........kwwkwwwwwwwkwwwwwwwk.',
          '........kwwwwkwwwwwwwwwwwwwk..',
          '....kkkkwwwwwwkwwwwwwwwwwwwk..',
          '...kwwwwkwwwwwwwwwwwppppppk...',
          '..kkwwwwkwwwwwpppppkpppppkkk..',
          '.kwwwwwwwppppwwwpwwwwwwwwwwwk.',
          '.kPPPPPPPPPPPPPPPPPPPPPPPPPPk.',
          '..kkkkkkkkkkkkkkkkkkkkkkkkkk..',
        ],
        cuteCloudsPalette,
      ),
    ],
  },
  {
    id: 'smallClouds',
    labelKey: 'stamp.smallClouds',
    allowHorizontalFlip: true,
    allowVerticalFlip: false,
    jitter: 2,
    variants: [
      pixelArt(['...ww.....', '..wssw.ww.', '.wsssswssw', 'wssssbsssb', 'BBBBBBBBBB'], smallCloudsPalette),
      pixelArt(['..www...', '.wsssww.', 'wssssssw', 'BBBBBBBB'], smallCloudsPalette),
      pixelArt(
        ['....www.....', '..wwsssw.ww.', '.wssssssswsw', 'wsssbsssssss', '.BBBBBBBBBB.'],
        smallCloudsPalette,
      ),
      pixelArt(['.ww...', 'wssww.', 'BBBBBB'], smallCloudsPalette),
      pixelArt(['......www...', '..www.ssswww', 'wwssssssssss', '.BBBBBBBBBB.'], smallCloudsPalette),
    ],
  },
  {
    id: 'softStones',
    labelKey: 'stamp.softStones',
    allowHorizontalFlip: true,
    allowVerticalFlip: false,
    jitter: 2,
    variants: [
      pixelArt(
        [
          '.....hhhhhh.....',
          '...hhllllllhh...',
          '..hlllllllllld..',
          '.hllllmmmmmmldd.',
          '.lllmmmmmmmmmdd.',
          'lmmmmmmmmmmmdddd',
          'mmmmmmmmmmmddddd',
          'DDDDDDDDDDDDDDDD',
        ],
        softStonesPalette,
      ),
      pixelArt(
        [
          '.....hh.....',
          '....hlld....',
          '....hlldd...',
          '...hllmdd...',
          '...hlmmmdd..',
          '..hllmmmddd.',
          '..llmmmmddd.',
          '.hlmmmmmdddd',
          '.lmmmmmmdddd',
          'lmmmmmmddddd',
          'DDDDDDDDDDDD',
        ],
        softStonesPalette,
      ),
      pixelArt(
        [
          '.......hhhhh........',
          '......hllllld.......',
          '.....hllllllldd.....',
          '.....lllmmmmmdd.....',
          '..hhhDmmmmmmmDhhh...',
          '.hllllDmmmmmDhllllh.',
          'hllllllDmmmDhlllllld',
          'lllmmmmmDDDlllmmmmdd',
          'lmmmmmmmdDhlmmmmmmdd',
          'mmmmmmmmdDlmmmmmmddd',
          'mmmmmmmddDmmmmmmdddd',
          'DDDDDDDDDDDDDDDDDDDD',
        ],
        softStonesPalette,
      ),
      pixelArt(
        [
          '......hh...',
          '.....hlld..',
          '.....hlldd.',
          '.....llmdd.',
          '.....lmmdd.',
          '.....lmmdd.',
          '.....lmmdd.',
          '.....lmmddd',
          '.....lmmddd',
          '.....lmmddd',
          '.hh..lmmddd',
          'hlld.lmmddd',
          'lmmddmmmddd',
          'DDDDDDDDDDD',
        ],
        softStonesPalette,
      ),
      pixelArt(
        [
          '....hhhhhhhh.....',
          '..hhllllllllhhh..',
          '.hlllllllllllllld',
          'llmmmmmmmmmmmmmdd',
          'lmmmmmmmmmmmmmddd',
          'DDDDDDDDDDDDDDDDD',
        ],
        softStonesPalette,
      ),
      pixelArt(['..hhh..', '.hllld.', 'hllmmdd', 'lmmmddd', 'DDDDDDD'], softStonesPalette),
      pixelArt(
        [
          '........hhhh..',
          '.......hlllld.',
          '......hllllldd',
          '......llmmmmdd',
          '..hhh.lmmmmmdd',
          '.hllldDmmmmmdd',
          'hlllllDmmmmddd',
          'lllmmmdDmmmddd',
          'lmmmmmddDmdddd',
          'mmmmmmdddDdddd',
          'DDDDDDDDDDDDDD',
        ],
        softStonesPalette,
      ),
    ],
  },
  {
    id: 'outlinedStones',
    labelKey: 'stamp.outlinedStones',
    allowHorizontalFlip: true,
    allowVerticalFlip: false,
    jitter: 2,
    variants: [
      pixelArt(
        [
          '.......kkkk.....',
          '....kkkhhhhk....',
          '...khhhllmmhkk..',
          '..khllllmmmmhhk.',
          '.khlllldddddddk.',
          'khllllddddddddhk',
          'kllldddddddddddk',
          'kldddddddddddddk',
          '.kkkkkkkkkkkkkk.',
        ],
        outlinedStonesPalette,
      ),
      pixelArt(
        [
          '.......k......',
          '......khk.....',
          '.....khlhk....',
          '....khllmk....',
          '....kllldhk...',
          '...khlllddk...',
          '...kllldddhk..',
          '..khlldddddk..',
          '..kllddddddhk.',
          '.khlddddddddk.',
          '.kldddddddddhk',
          'khdddddddddddk',
          '.kkkkkkkkkkkk.',
        ],
        outlinedStonesPalette,
      ),
      pixelArt(
        [
          '..........kk..........',
          '........kkhhk.........',
          '.......khhlmhkk.......',
          '......khlllmmhhk......',
          '......kllllddddk......',
          '....kkkkkldddddkk.....',
          '...khhhhhkddkkkhhkk...',
          '..khlllldkdkhhhllhhk..',
          '.khllldddkdklllllmmhk.',
          '.kllldddddkklllldddddk',
          '.kllddddddkklllddddddk',
          'khldddddddkklldddddddk',
          'klddddddddkklddddddddk',
          '.kkkkkkkkk..kkkkkkkkk.',
        ],
        outlinedStonesPalette,
      ),
      pixelArt(
        [
          '.......k.....',
          '......khkk...',
          '.....khlhhk..',
          '.....kllmmdk.',
          '....khllmddk.',
          '....kmlldddk.',
          '....kmmmdddk.',
          '....kmmmdddk.',
          '....kmmddddk.',
          '....kmmddddk.',
          '....kmmdddddk',
          '...kkmddddddk',
          '..khhkddddddk',
          '.khlddkdddddk',
          'khldddkdddddk',
          '.kkkkkkkkkkk.',
        ],
        outlinedStonesPalette,
      ),
      pixelArt(
        [
          '.......kkk.......',
          '.....kkhhhkkkk...',
          '..kkkhhlllhhhhk..',
          '.khhhllllmmmmmhk.',
          '.kllllldddddmmmhk',
          'khllldddddddddddk',
          'klddddddddddddddk',
          '.kkkkkkkkkkkkkkk.',
        ],
        outlinedStonesPalette,
      ),
      pixelArt(
        ['....kk...', '...khhk..', '..khlmhk.', '.khlldddk', 'khldddddk', 'klddddddk', '.kkkkkkk.'],
        outlinedStonesPalette,
      ),
      pixelArt(
        [
          '.........kkk....',
          '........khhhkk..',
          '.......khlllhdk.',
          '......khllllddk.',
          '......kllllddddk',
          '....kkkllldddddk',
          '..kkhhhkkddddddk',
          '.khhlllhdkdddddk',
          '.klllddddkdddddk',
          '.kllddddddkkkkk.',
          'khldddddddk.....',
          'klddddddddk.....',
          '.kkkkkkkkk......',
        ],
        outlinedStonesPalette,
      ),
    ],
  },
  {
    id: 'grayStones',
    labelKey: 'stamp.grayStones',
    allowHorizontalFlip: true,
    allowVerticalFlip: false,
    jitter: 2,
    variants: [
      pixelArt(
        [
          '.....hhhhhh.....',
          '...hhllllllhh...',
          '..hlllllllllld..',
          '.hllllmmmmmmldd.',
          '.lllmmmmmmmmmdd.',
          'lmmmmmmmmmmmdddd',
          'mmmmmmmmmmmddddd',
          'DDDDDDDDDDDDDDDD',
        ],
        grayStonesPalette,
      ),
      pixelArt(
        [
          '.....hh.....',
          '....hlld....',
          '....hlldd...',
          '...hllmdd...',
          '...hlmmmdd..',
          '..hllmmmddd.',
          '..llmmmmddd.',
          '.hlmmmmmdddd',
          '.lmmmmmmdddd',
          'lmmmmmmddddd',
          'DDDDDDDDDDDD',
        ],
        grayStonesPalette,
      ),
      pixelArt(
        [
          '.......hhhhh........',
          '......hllllld.......',
          '.....hllllllldd.....',
          '.....lllmmmmmdd.....',
          '..hhhDmmmmmmmDhhh...',
          '.hllllDmmmmmDhllllh.',
          'hllllllDmmmDhlllllld',
          'lllmmmmmDDDlllmmmmdd',
          'lmmmmmmmdDhlmmmmmmdd',
          'mmmmmmmmdDlmmmmmmddd',
          'mmmmmmmddDmmmmmmdddd',
          'DDDDDDDDDDDDDDDDDDDD',
        ],
        grayStonesPalette,
      ),
      pixelArt(
        [
          '......hh...',
          '.....hlld..',
          '.....hlldd.',
          '.....llmdd.',
          '.....lmmdd.',
          '.....lmmdd.',
          '.....lmmdd.',
          '.....lmmddd',
          '.....lmmddd',
          '.....lmmddd',
          '.hh..lmmddd',
          'hlld.lmmddd',
          'lmmddmmmddd',
          'DDDDDDDDDDD',
        ],
        grayStonesPalette,
      ),
      pixelArt(
        [
          '....hhhhhhhh.....',
          '..hhllllllllhhh..',
          '.hlllllllllllllld',
          'llmmmmmmmmmmmmmdd',
          'lmmmmmmmmmmmmmddd',
          'DDDDDDDDDDDDDDDDD',
        ],
        grayStonesPalette,
      ),
      pixelArt(['..hhh..', '.hllld.', 'hllmmdd', 'lmmmddd', 'DDDDDDD'], grayStonesPalette),
      pixelArt(
        [
          '........hhhh..',
          '.......hlllld.',
          '......hllllldd',
          '......llmmmmdd',
          '..hhh.lmmmmmdd',
          '.hllldDmmmmmdd',
          'hlllllDmmmmddd',
          'lllmmmdDmmmddd',
          'lmmmmmddDmdddd',
          'mmmmmmdddDdddd',
          'DDDDDDDDDDDDDD',
        ],
        grayStonesPalette,
      ),
    ],
  },
  {
    id: 'darkPebbles',
    labelKey: 'stamp.darkPebbles',
    allowHorizontalFlip: true,
    allowVerticalFlip: false,
    jitter: 2,
    variants: [
      pixelArt(
        [
          '.......kkkk.....',
          '....kkkhhhhk....',
          '...khhhllmmhkk..',
          '..khllllmmmmhhk.',
          '.khlllldddddddk.',
          'khllllddddddddhk',
          'kllldddddddddddk',
          'kldddddddddddddk',
          '.kkkkkkkkkkkkkk.',
        ],
        darkPebblesPalette,
      ),
      pixelArt(
        [
          '.......k......',
          '......khk.....',
          '.....khlhk....',
          '....khllmk....',
          '....kllldhk...',
          '...khlllddk...',
          '...kllldddhk..',
          '..khlldddddk..',
          '..kllddddddhk.',
          '.khlddddddddk.',
          '.kldddddddddhk',
          'khdddddddddddk',
          '.kkkkkkkkkkkk.',
        ],
        darkPebblesPalette,
      ),
      pixelArt(
        [
          '..........kk..........',
          '........kkhhk.........',
          '.......khhlmhkk.......',
          '......khlllmmhhk......',
          '......kllllddddk......',
          '....kkkDDldddddkk.....',
          '...khhhhhDddDDDhhkk...',
          '..khlllldDdDhhhllhhk..',
          '.khllldddDdDlllllmmhk.',
          '.kllldddddDDlllldddddk',
          '.kllddddddkklllddddddk',
          'khldddddddkklldddddddk',
          'klddddddddkklddddddddk',
          '.kkkkkkkkk..kkkkkkkkk.',
        ],
        darkPebblesPalette,
      ),
      pixelArt(
        [
          '.......k.....',
          '......khkk...',
          '.....khlhhk..',
          '.....kllmmdk.',
          '....khllmddk.',
          '....kmlldddk.',
          '....kmmmdddk.',
          '....kmmmdddk.',
          '....kmmddddk.',
          '....kmmddddk.',
          '....kmmdddddk',
          '...kkmddddddk',
          '..khhDddddddk',
          '.khlddDdddddk',
          'khldddDdddddk',
          '.kkkkkkkkkkk.',
        ],
        darkPebblesPalette,
      ),
      pixelArt(
        [
          '.......kkk.......',
          '.....kkhhhkkkk...',
          '..kkkhhlllhhhhk..',
          '.khhhllllmmmmmhk.',
          '.kllllldddddmmmhk',
          'khllldddddddddddk',
          'klddddddddddddddk',
          '.kkkkkkkkkkkkkkk.',
        ],
        darkPebblesPalette,
      ),
      pixelArt(
        ['....kk...', '...khhk..', '..khlmhk.', '.khlldddk', 'khldddddk', 'klddddddk', '.kkkkkkk.'],
        darkPebblesPalette,
      ),
      pixelArt(
        [
          '.........kkk....',
          '........khhhkk..',
          '.......khlllhdk.',
          '......khllllddk.',
          '......kllllddddk',
          '....kkkllldddddk',
          '..kkhhhDDddddddk',
          '.khhlllhdDdddddk',
          '.klllddddDdddddk',
          '.kllddddddkkkkk.',
          'khldddddddk.....',
          'klddddddddk.....',
          '.kkkkkkkkk......',
        ],
        darkPebblesPalette,
      ),
    ],
  },
  {
    id: 'grassyRocks',
    labelKey: 'stamp.grassyRocks',
    allowHorizontalFlip: true,
    allowVerticalFlip: false,
    jitter: 2,
    variants: [
      pixelArt(
        [
          '.......kkkk......',
          '....kkkhhhhk.....',
          '...khhhllmmhkk...',
          '..khllllmmmmhhk..',
          '.kGlllGdddGdddG..',
          'khGlllGGddGdddGG.',
          'kGGGGGGGdGGGGGGG.',
          'GgggggggGgggggggg',
          '.kkkkkkkkkkkkkk..',
        ],
        grassyRocksPalette,
      ),
      pixelArt(
        [
          '.......k......',
          '......khk.....',
          '.....khlhk....',
          '....khllmk....',
          '....kllldhk...',
          '...khlllddk...',
          '...kllldddhk..',
          '..khlldddddk..',
          '..GlldGdddGhk.',
          '.kGlddGGddGdk.',
          '.GGGGGGGdGGGhk',
          'GgggggggGggggk',
          '.kkkkkkkkkkkk.',
        ],
        grassyRocksPalette,
      ),
      pixelArt(
        [
          '..........kk...........',
          '........kkhhk..........',
          '.......khhlmhkk........',
          '......khlllmmhhk.......',
          '......kllllddddk.......',
          '....kkkkkldddddkk......',
          '...khhhhhkddkkkhhkk....',
          '..khlllldkdkhhhllhhk...',
          '.khllldddkdklllllmmhk..',
          '.kGlldGdddkkGlllGdddGk.',
          '.kGlddGGddkkGlldGGddGk.',
          'kGGGGGGGddkGGGGGGGdGGG.',
          'GggggggggdGgggggggGgggg',
          '.kkkkkkkkk..kkkkkkkkk..',
        ],
        grassyRocksPalette,
      ),
      pixelArt(
        [
          '.......k.....',
          '......khkk...',
          '.....khlhhk..',
          '.....kllmmdk.',
          '....khllmddk.',
          '....kmlldddk.',
          '....kmmmdddk.',
          '....kmmmdddk.',
          '....kmmddddk.',
          '....kmmddddk.',
          '....kmmdddddk',
          '..GkkmGdddGdk',
          '..GhhkGGddGdk',
          '.GGGGGGGdGGGk',
          'GgggggggGgggg',
          '.kkkkkkkkkkk.',
        ],
        grassyRocksPalette,
      ),
      pixelArt(
        [
          '.......kkk.......',
          '.....kkhhhkkkk...',
          '..kkkhhlllhhhhk..',
          '.kGhhlGllmGmmmGk.',
          '.kGlllGGddGdmmGGk',
          'kGGGGGGGdGGGGGGGk',
          'GgggggggGgggggggg',
          '.kkkkkkkkkkkkkkk.',
        ],
        grassyRocksPalette,
      ),
      pixelArt(
        ['....kk...', '...khhk..', '..GhlmGk.', '.kGlldGGk', 'kGGGGGGGk', 'Ggggggggg', '.kkkkkkk.'],
        grassyRocksPalette,
      ),
      pixelArt(
        [
          '.........kkk....',
          '........khhhkk..',
          '.......khlllhdk.',
          '......khllllddk.',
          '......kllllddddk',
          '....kkkllldddddk',
          '..kkhhhkkddddddk',
          '.khhlllhdkdddddk',
          '.kGlldGddkdddddk',
          '.kGlddGGddkkkkk.',
          'kGGGGGGGddk.....',
          'Gggggggggdk.....',
          '.kkkkkkkkk......',
        ],
        grassyRocksPalette,
      ),
    ],
  },
];

export function getNatureStampPreset(id: NatureStampId): NatureStampPreset | undefined {
  return NATURE_STAMP_PRESETS.find((preset) => preset.id === id);
}

export type StampCategoryId = 'grass' | 'leaves' | 'clouds' | 'stones';

export interface StampCategory {
  id: StampCategoryId;
  labelKey: `stamp.category.${StampCategoryId}`;
  presets: readonly NatureStampPreset[];
}

/**
 * A set of stamps the Stamp tool offers, sorted into categories. Nature comes with Baipix and
 * can't be edited; the sprite library will add its own collections next to it.
 */
export interface StampCollection {
  id: 'nature';
  labelKey: `stamp.collection.${'nature'}`;
  categories: readonly StampCategory[];
}

/** Where each category's stamps start in the presets list, which is sorted by category. */
const CATEGORY_STARTS: readonly [StampCategoryId, NatureStampId][] = [
  ['grass', 'grassTufts'],
  ['leaves', 'greenLeaves'],
  ['clouds', 'dayClouds'],
  ['stones', 'softStones'],
];

const natureCategories = (): StampCategory[] =>
  CATEGORY_STARTS.map(([id, first], k) => {
    const start = NATURE_STAMP_PRESETS.findIndex((preset) => preset.id === first);
    const next = CATEGORY_STARTS[k + 1];
    const end = next ? NATURE_STAMP_PRESETS.findIndex((preset) => preset.id === next[1]) : undefined;
    return { id, labelKey: `stamp.category.${id}`, presets: NATURE_STAMP_PRESETS.slice(start, end) };
  });

export const STAMP_COLLECTIONS: readonly StampCollection[] = [
  { id: 'nature', labelKey: 'stamp.collection.nature', categories: natureCategories() },
];
