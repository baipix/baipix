/**
 * Animated pictures for the Draw page, computed at build time: a starting picture and a
 * timeline of pixels placed or cleared. PixelPlay.astro plays them on a canvas in the browser.
 */
import { fromHex, toHex } from '../../src/engine/color';
import { renderGeometry, toSvg } from '../../src/engine/export/svg';
import type { Point } from '../../src/engine/math';
import { outlinePixels } from '../../src/engine/outline';
import { gradientColor, gradientT, sortedStops } from '../../src/engine/gradient';
import { brush, isDoubledCorner, line } from '../../src/engine/raster';
import { PaletteIndex } from '../../src/engine/palette';
import { getNatureStampPreset, type NatureStampId } from '../../src/engine/stampBrushes';
import { pack } from '../../src/engine/color';
import { Editor } from '../../src/engine/editor';
import type { ToolId, ToolOptions } from '../../src/engine/tools';
import { galleryDoc } from './gallery';

export interface PixelAnimation {
  w: number;
  h: number;
  /** Colors as #rrggbb; pixels refer to them by index + 1 (0 is empty). */
  palette: string[];
  /** The picture before the first event, one palette index + 1 per pixel, row by row. */
  start: number[];
  /** Flat list of events: time (ms), x, y, palette index + 1 (0 clears the pixel). */
  events: number[];
  /** Time after the last event before the loop starts over. */
  hold: number;
  /** Strength of the light around a pixel that was just placed, 0 for none. */
  glow: number;
  /** The moment shown still, when the visitor asked for reduced motion. */
  still: number;
  /** The tool's cursor, drawn over the picture, and where it is: time (ms), x, y in art pixels. */
  tool?: 'pencil' | 'bucket' | 'spray' | 'gradient' | 'stamp';
  cursor?: number[];
}

/** Collects pixels and events, and keeps the palette as colors come in. */
class Timeline {
  palette: string[] = [];
  start: number[];
  events: number[] = [];
  constructor(
    public w: number,
    public h: number,
  ) {
    this.start = new Array(w * h).fill(0);
  }
  index(hex: string) {
    let i = this.palette.indexOf(hex);
    if (i < 0) i = this.palette.push(hex) - 1;
    return i + 1;
  }
  base(x: number, y: number, hex: string | null) {
    this.start[y * this.w + x] = hex ? this.index(hex) : 0;
  }
  at(t: number, x: number, y: number, hex: string | null) {
    this.events.push(Math.round(t), x, y, hex ? this.index(hex) : 0);
  }
  tool?: PixelAnimation['tool'];
  cursor: number[] = [];
  /** Where the tool's cursor is at `t`, in art pixels (it moves in a straight line between points). */
  point(t: number, x: number, y: number) {
    this.cursor.push(Math.round(t), +x.toFixed(2), +y.toFixed(2));
  }
  /** `still` defaults to the end of the timeline. */
  done(hold: number, glow: number, still?: number): PixelAnimation {
    const { w, h, palette, start } = this;
    // Sorted by time (stable), so the player can walk through them in order.
    const list: number[][] = [];
    for (let i = 0; i < this.events.length; i += 4) list.push(this.events.slice(i, i + 4));
    list.sort((a, b) => a[0] - b[0]);
    const events = list.flat();
    const shown = still ?? events[events.length - 4] ?? 0;
    const cursor = this.tool ? { tool: this.tool, cursor: this.cursor } : {};
    return { w, h, palette, start, events, hold, glow, still: shown, ...cursor };
  }
}

/** A tiny seeded random, so every build draws the same pictures. */
function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

/** Sweetie 16, like the other pictures of the page. */
const S = {
  ink: '#1a1c2c',
  plum: '#5d275d',
  red: '#b13e53',
  orange: '#ef7d57',
  yellow: '#ffcd75',
  lime: '#a7f070',
  green: '#38b764',
  teal: '#257179',
  navy: '#29366f',
  blue: '#3b5dc9',
  sky: '#41a6f6',
  cyan: '#73eff7',
  white: '#f4f4f4',
  silver: '#94b0c2',
  slate: '#566c86',
  dark: '#333c57',
  pink: '#ff4d8d',
};

// ---- Hero: a lake at sunset ---------------------------------------------------------------------

/** Dusk colors, from the top of the sky down to the glow on the horizon. */
const DUSK = [
  '#3f3f9c',
  '#4f4aa8',
  '#6450b0',
  '#7c4fae',
  '#964fab',
  '#b04fa6',
  '#cc5299',
  '#e2608f',
  '#f27d84',
  '#f79a76',
  '#f9bf7c',
  '#fbe396',
];
const NIGHT = {
  deep: '#1f1b5c',
  water: '#2f2a7a',
  block: '#4b3a8f',
  wall: '#6a3f9c',
  rim: '#e2608f',
  lit: '#f9bf7c',
};

/** Smooth noise in [0, 1] on a grid of `cell` pixels: blocky edges, the way pixel art clouds are drawn. */
function blockNoise(seed: number, cell: number) {
  const hash = (i: number, j: number) => {
    let n = (i * 374761393 + j * 668265263 + seed * 2147483647) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 2 ** 32;
  };
  return (x: number, y: number) => {
    const fx = x / cell;
    const fy = y / cell;
    const i = Math.floor(fx);
    const j = Math.floor(fy);
    const u = fx - i;
    const v = fy - j;
    const top = hash(i, j) * (1 - u) + hash(i + 1, j) * u;
    const bottom = hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u;
    return top * (1 - v) + bottom * v;
  };
}

/**
 * A city by the water at dusk, as a function from a pixel to its color. `isCity` tells the
 * buildings apart from the sky and the water, to split the picture into layers.
 */
function duskCity(w: number, seed = 0) {
  const horizon = 44;
  const shore = 50;
  const random = seeded(19 + seed);
  const jitter = blockNoise(4, 5);
  const puff = blockNoise(9, 4);
  const streak = blockNoise(12, 6);

  // The sky in flat bands, their edges broken into steps; brightest just above the city.
  const band = (x: number, y: number) => {
    const t = Math.max(0, (y + (jitter(x, y * 2) - 0.5) * 5) / horizon);
    return Math.min(DUSK.length - 1, Math.floor(t ** 0.8 * DUSK.length));
  };

  // Clouds: long blobs, lighter than the sky behind them, with a bright top edge.
  const clouds = [
    { x: 30, y: 9, rx: 22, ry: 3 },
    { x: 118, y: 13, rx: 26, ry: 3.5 },
    { x: 70, y: 21, rx: 30, ry: 3.5 },
    { x: 14, y: 26, rx: 18, ry: 3 },
    { x: 140, y: 27, rx: 24, ry: 3 },
    { x: 92, y: 32, rx: 34, ry: 3 },
    { x: 36, y: 36, rx: 26, ry: 2.5 },
  ];
  const inCloud = (x: number, y: number) =>
    clouds.some((c) => ((x - c.x) / c.rx) ** 2 + ((y - c.y) / c.ry) ** 2 < 0.55 + puff(x, y * 1.6) * 0.9);

  // Two rows of buildings: a far skyline in the glow, and a nearer one in shadow.
  const skyline = (seed: number, min: number, max: number, widths: [number, number], gaps: number) => {
    const r = seeded(seed);
    const tops: number[] = [];
    while (tops.length < w) {
      const width = widths[0] + Math.floor(r() * (widths[1] - widths[0]));
      // Taller towers towards the middle, and now and then a gap down to the low roofs.
      const middle = Math.max(0, 1 - Math.abs(tops.length / w - 0.45) * 2);
      const height = r() < gaps ? 0.05 : r() ** 1.6 * (0.45 + middle * 0.55);
      const top = Math.round(max - (max - min) * height);
      for (let k = 0; k < width; k++) tops.push(top);
    }
    return tops;
  };
  const far = skyline(7 + seed, 18, 43, [2, 6], 0.3);
  const near = skyline(13 + seed, 37, 47, [4, 11], 0.15);
  const windows = new Set<number>();
  for (let i = 0; i < 70; i++) windows.add(Math.floor(random() * w) + (40 + Math.floor(random() * 9)) * w);

  const isCity = (x: number, y: number) => y < shore && y >= Math.min(far[x], near[x]);
  const color = (x: number, y: number): string => {
    if (y < shore) {
      if (y >= near[x]) {
        if (y === near[x]) return NIGHT.rim;
        if (windows.has(y * w + x) && x % 2 === 0) return NIGHT.lit;
        return y > 47 ? NIGHT.block : NIGHT.wall;
      }
      if (y >= far[x]) return DUSK[7];
      if (y >= horizon) return DUSK[DUSK.length - 1];
      const b = band(x, y);
      if (inCloud(x, y)) return DUSK[Math.min(DUSK.length - 1, b + (inCloud(x, y - 1) ? 2 : 3))];
      return DUSK[b];
    }
    // Water: dark, with the sky's colors laid in short horizontal streaks, brightest under the glow.
    const d = y - shore;
    const glow = 1 - Math.min(1, Math.abs(x - 72) / 64);
    // One streak every other row, longer and brighter under the glow.
    if (d % 2 === 1 && streak(x, y * 7) > 0.66 - glow * 0.3) {
      const k = DUSK.length - 1 - Math.floor(d * 0.5) - Math.floor((1 - glow) * 5);
      return DUSK[Math.max(4, k)];
    }
    return d < 6 ? NIGHT.water : NIGHT.deep;
  };
  return { color, isCity };
}

function hero(): PixelAnimation {
  const w = 160;
  const h = 64;
  const { color } = duskCity(w);
  const t = new Timeline(w, h);
  const random = seeded(23);
  const all: Point[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) all.push({ x, y });
  // A few pixels missing from the start, put in place one after the other.
  const missing = all.filter(() => random() < 0.035);
  const missingSet = new Set(missing.map((p) => p.y * w + p.x));
  for (const p of all) t.base(p.x, p.y, missingSet.has(p.y * w + p.x) ? null : color(p.x, p.y));
  const order = missing.map((p) => ({ p, k: random() })).sort((a, b) => a.k - b.k);
  const fill = 5200;
  order.forEach(({ p }, i) => t.at(400 + (i / order.length) ** 1.4 * fill, p.x, p.y, color(p.x, p.y)));
  // Then now and then, a pixel goes out and comes back.
  let time = 400 + fill + 600;
  for (let i = 0; i < 70; i++) {
    const p = all[Math.floor(random() * all.length)];
    t.at(time, p.x, p.y, null);
    t.at(time + 500 + random() * 500, p.x, p.y, color(p.x, p.y));
    time += 120 + random() * 160;
  }
  // The same pixels leave again, quietly, so the loop starts where it began.
  time += 1200;
  order.forEach(({ p }, i) => t.at(time + (i / order.length) * 1600, p.x, p.y, null));
  return t.done(300, 1, 400 + fill);
}

// ---- Draw: the pencil, with pixel perfect --------------------------------------------------------

/** A wavy stroke as a hand would draw it: one pixel at a time, sideways then down. */
function handStroke(): Point[] {
  const points: Point[] = [];
  let x = 1;
  let y = 6;
  points.push({ x, y });
  for (let t = 2; t <= 30; t++) {
    const ty = Math.round(6 - 4.5 * Math.sin(((t - 1) / 29) * Math.PI * 2));
    while (x < t) points.push({ x: ++x, y });
    while (y !== ty) points.push({ x, y: (y += Math.sign(ty - y)) });
  }
  return points;
}

/** The same stroke drawn twice: as is (doubled corners in pink), and with pixel perfect on. */
function pencil() {
  const stroke = handStroke();
  const raw = new Timeline(32, 12);
  const perfect = new Timeline(32, 12);
  raw.tool = perfect.tool = 'pencil';
  const kept: Point[] = [];
  const step = 45;
  stroke.forEach((p, i) => {
    const time = 300 + i * step;
    raw.at(time, p.x, p.y, S.blue);
    if (kept.length >= 2 && isDoubledCorner(kept[kept.length - 2], kept[kept.length - 1], p)) {
      const corner = kept.pop()!;
      raw.at(time, corner.x, corner.y, S.pink);
      perfect.at(time, corner.x, corner.y, null);
    }
    kept.push(p);
    perfect.at(time, p.x, p.y, S.blue);
    raw.point(time, p.x + 0.5, p.y + 0.5);
    perfect.point(time, p.x + 0.5, p.y + 0.5);
  });
  const removed = stroke.length - kept.length;
  return { raw: raw.done(2400, 0.5), perfect: perfect.done(2400, 0.5), removed };
}

// ---- Draw: paint bucket and spray --------------------------------------------------------------

const POT = [
  '....######....',
  '..##......##..',
  '.#..........#.',
  '#............#',
  '#............#',
  '#....####....#',
  '#...#....#...#',
  '#...#....#...#',
  '#....####....#',
  '#............#',
  '.#..........#.',
  '..##......##..',
  '....######....',
];

/** A ring drawn as a line, then filled from one click: the color spreads ring after ring. */
function bucket(): PixelAnimation {
  const w = 16;
  const h = 15;
  const t = new Timeline(w, h);
  t.tool = 'bucket';
  const wall = new Set<number>();
  POT.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === '#') {
        t.base(x + 1, y + 1, S.silver);
        wall.add((y + 1) * w + x + 1);
      }
    }),
  );
  // Flood fill from the click, between the two rings.
  const seen = new Set<number>([4 * w + 4]);
  let ring: Point[] = [{ x: 4, y: 4 }];
  // The bucket comes in from the bottom right and clicks between the two rings.
  t.point(150, 13, 13);
  t.point(520, 4.5, 4.5);
  let time = 600;
  while (ring.length) {
    for (const p of ring) t.at(time, p.x, p.y, S.sky);
    const next: Point[] = [];
    for (const p of ring)
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const x = p.x + dx;
        const y = p.y + dy;
        const k = y * w + x;
        if (x < 0 || y < 0 || x >= w || y >= h || seen.has(k) || wall.has(k)) continue;
        // Stay inside the outer ring.
        if (x < 1 || y < 1 || x > 14 || y > 13) continue;
        const row = POT[y - 1];
        const left = row.indexOf('#') + 1;
        const right = row.lastIndexOf('#') + 1;
        if (x < left || x > right) continue;
        seen.add(k);
        next.push({ x, y });
      }
    ring = next;
    time += 70;
  }
  t.point(time + 400, 4.5, 4.5);
  return t.done(2000, 0.6);
}

const WINDOW = [
  '..############..',
  '.#............#.',
  '#..............#',
  '#..............#',
  '#..............#',
  '#..............#',
  '#..............#',
  '#..............#',
  '#..............#',
  '#..............#',
  '#..............#',
  '.#............#.',
  '..############..',
];

/**
 * The gradient tool dragged down a window: a dusk sky in three palette colors, dithered from one
 * to the next, redrawn as the drag goes, like in the editor.
 */
function gradient(): PixelAnimation {
  const w = 16;
  const h = 15;
  const t = new Timeline(w, h);
  t.tool = 'gradient';
  const inside: Point[] = [];
  WINDOW.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === '#') t.base(x, y + 1, S.ink);
      else if (x > row.indexOf('#') && x < row.lastIndexOf('#')) inside.push({ x, y: y + 1 });
    }),
  );
  const colors = [S.navy, S.plum, S.orange];
  const stops = sortedStops(colors.map((c, i) => ({ at: i / 2, color: fromHex(c)! })));
  const from = { x: 8, y: 2 };
  t.point(150, 11, 14);
  t.point(560, from.x, from.y);
  // The end of the drag goes down step by step; each step redraws what changed.
  const shown = new Map<number, string>();
  let time = 700;
  for (let to = 3; to <= 12; to++) {
    t.point(time, from.x, to);
    for (const p of inside) {
      const c = gradientColor(
        stops,
        gradientT('linear', from, { x: from.x, y: to }, p.x, p.y),
        'bayer',
        p.x,
        p.y,
      );
      const hex = toHex(c);
      const k = p.y * w + p.x;
      if (shown.get(k) === hex) continue;
      shown.set(k, hex);
      t.at(time, p.x, p.y, hex);
    }
    time += 110;
  }
  t.point(time + 400, from.x, 12);
  return t.done(2200, 0.25);
}

/** Spray along a curve: dots land around the cursor, a few at a time, in one color like the tool. */
function spray(): PixelAnimation {
  const w = 16;
  const h = 15;
  const t = new Timeline(w, h);
  t.tool = 'spray';
  const random = seeded(31);
  let time = 400;
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 1.6 + 0.6;
    const cx = 7.5 + Math.cos(a) * 4.5;
    const cy = 7 + Math.sin(a) * 4.5;
    t.point(time, cx, cy);
    for (let k = 0; k < 2; k++) {
      const r = random() * 2.6;
      const b = random() * Math.PI * 2;
      const x = Math.round(cx + Math.cos(b) * r);
      const y = Math.round(cy + Math.sin(b) * r);
      if (x >= 0 && y >= 0 && x < w && y < h) t.at(time, x, y, S.yellow);
    }
    time += 55;
  }
  return t.done(2000, 1);
}

/** Sweetie 16 for the engine: the palette the stamps and the outline pick their colors from. */
const SWEETIE = new PaletteIndex(
  Object.entries(S)
    .filter(([name]) => name !== 'pink')
    .map(([, hex]) => fromHex(hex)!),
);

/**
 * The Stamp tool: two clouds clicked in the sky, then a drag along the bottom scatters grass. Each
 * stamp lands whole, in the closest colors of the palette, like with Palette colors on.
 */
function stamp(): PixelAnimation {
  const w = 16;
  const h = 15;
  const t = new Timeline(w, h);
  t.tool = 'stamp';
  /** Lays a stamp with its bottom middle at (x, y), the point under the cursor. */
  const put = (time: number, id: NatureStampId, variant: number, x: number, y: number, flip = false) => {
    const v = getNatureStampPreset(id)!.variants[variant];
    const left = x - Math.floor(v.width / 2);
    const top = y - v.height;
    for (let dy = 0; dy < v.height; dy++)
      for (let dx = 0; dx < v.width; dx++) {
        const c = v.pixels[dy * v.width + (flip ? v.width - 1 - dx : dx)];
        if (c >>> 24 === 0) continue;
        const px = left + dx;
        const py = top + dy;
        if (px >= 0 && py >= 0 && px < w && py < h) t.at(time, px, py, toHex(SWEETIE.nearest(c)));
      }
    t.point(time, x, y);
  };
  t.point(150, 14, 12);
  put(600, 'smallClouds', 0, 10, 5);
  t.point(1100, 4, 8);
  put(1300, 'smallClouds', 3, 4, 8);
  t.point(1900, 1, 15);
  const tufts: [number, number, boolean][] = [
    [3, 0, false],
    [8, 1, true],
    [13, 2, false],
  ];
  tufts.forEach(([x, variant, flip], i) => put(2200 + i * 320, 'grassBlades', variant, x, 15, flip));
  return t.done(2200, 0.6);
}

/** An arc drawn with a pen: the tip grows from 1 pixel as the pen presses, then thins as it lifts. */
function pressure(): PixelAnimation {
  const w = 16;
  const h = 15;
  const t = new Timeline(w, h);
  t.tool = 'pencil';
  const laid = new Set<number>();
  t.point(150, 2, 12);
  let time = 500;
  const steps = 30;
  for (let i = 0; i <= steps; i++) {
    const k = i / steps;
    const x = 1.5 + k * 12;
    const y = 11 - Math.sin(k * Math.PI) * 6;
    const size = 1 + Math.round(Math.sin(k * Math.PI) * 3);
    t.point(time, x + 0.5, y + 0.5);
    brush(
      Math.round(x),
      Math.round(y),
      size,
      (px, py) => {
        const key = py * w + px;
        if (px < 0 || py < 0 || px >= w || py >= h || laid.has(key)) return;
        laid.add(key);
        t.at(time, px, py, S.blue);
      },
      true,
    );
    time += 60;
  }
  return t.done(2400, 0.5);
}

/**
 * Outline as you paint: the pencil lays its color, and the pixels beside the stroke take the next
 * darker color of its ramp in the palette, covered again where the stroke comes back over them.
 */
function outlinePaint(): PixelAnimation {
  const w = 16;
  const h = 15;
  const t = new Timeline(w, h);
  t.tool = 'pencil';
  const color = S.orange;
  const edge = toHex(SWEETIE.shade(fromHex(color)!, -1, 'ramp') ?? fromHex(S.red)!);
  const painted = new Set<number>();
  t.point(150, 2, 12);
  let time = 500;
  const steps = 30;
  for (let i = 0; i <= steps; i++) {
    const k = i / steps;
    const x = Math.round(2 + k * 11);
    const y = Math.round(7 - Math.sin(k * Math.PI * 2) * 3);
    t.point(time, x + 0.5, y + 0.5);
    const fresh: number[] = [];
    brush(x, y, 2, (px, py) => {
      const key = py * w + px;
      if (px < 0 || py < 0 || px >= w || py >= h || painted.has(key)) return;
      painted.add(key);
      fresh.push(key);
      t.at(time, px, py, color);
    });
    for (const key of fresh) {
      const px = key % w;
      const py = (key - px) / w;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = px + dx;
        const ny = py + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || painted.has(ny * w + nx)) continue;
        t.at(time, nx, ny, edge);
      }
    }
    time += 55;
  }
  return t.done(2400, 0.4);
}

// ---- Symmetry: one side drawn, the other follows ----------------------------------------------

function symmetry(): PixelAnimation {
  const doc = galleryDoc('starfighter.baipix');
  const ship = doc.layers.find((l) => l.name === 'Starfighter')!;
  const { width: w, height: h } = doc;
  const t = new Timeline(w, h);
  const hex = (x: number, y: number) => {
    const c = ship.pixels[y * w + x];
    return c >>> 24 ? toHex(c) : null;
  };
  const half = Math.ceil(w / 2);
  let time = 300;
  // Drawn from the nose down, the left half; the mirror lands at the same time.
  for (let y = 0; y < h; y++)
    for (let x = half - 1; x >= 0; x--) {
      const c = hex(x, y);
      if (!c) continue;
      t.at(time, x, y, c);
      const m = hex(w - 1 - x, y);
      if (m) t.at(time, w - 1 - x, y, m);
      time += 14;
    }
  return t.done(2600, 0.5);
}

// ---- Tile preview: one tile drawn, nine copies follow ------------------------------------------

function tiles(): PixelAnimation {
  const random = seeded(3);
  const tile: string[] = [];
  for (let y = 0; y < 16; y++) {
    const row = Math.floor(y / 4);
    for (let x = 0; x < 16; x++) {
      const bx = (x + (row % 2) * 4) % 8;
      const mortar = y % 4 === 3 || bx === 7;
      let color = mortar ? S.dark : S.red;
      if (!mortar && y % 4 === 0) color = S.orange;
      else if (!mortar && random() < 0.12) color = S.plum;
      tile.push(color);
    }
  }
  const t = new Timeline(48, 48);
  // Mortar first, then the bricks, then their light top edge and the specks.
  const order: number[] = [];
  const pass = (keep: (c: string) => boolean) => tile.forEach((c, i) => keep(c) && order.push(i));
  pass((c) => c === S.dark);
  pass((c) => c === S.red || c === S.plum);
  let time = 300;
  for (const i of order) {
    const x = i % 16;
    const y = Math.floor(i / 16);
    const c = tile[i] === S.plum ? S.red : tile[i];
    for (let ty = 0; ty < 3; ty++) for (let tx = 0; tx < 3; tx++) t.at(time, x + tx * 16, y + ty * 16, c);
    time += 9;
  }
  time += 200;
  tile.forEach((c, i) => {
    if (c !== S.orange && c !== S.plum) return;
    const x = i % 16;
    const y = Math.floor(i / 16);
    for (let ty = 0; ty < 3; ty++) for (let tx = 0; tx < 3; tx++) t.at(time, x + tx * 16, y + ty * 16, c);
    time += 14;
  });
  return t.done(2400, 0.4);
}

// ---- Start: tracing over a reference image ----------------------------------------------------

/** An apple, as smooth shapes: the reference image, and what each pixel of the tracing samples. */
const APPLE = {
  body: { cx: 12, cy: 14.5, rx: 8.6, ry: 7.6 },
  leaf: { cx: 15.6, cy: 5.2, rx: 3.2, ry: 1.5, angle: -28 },
  stem: { x: 11.4, y: 3, w: 1.3, h: 4.5 },
  light: { x: 8.5, y: 11 },
};

const inEllipse = (
  e: { cx: number; cy: number; rx: number; ry: number; angle?: number },
  x: number,
  y: number,
) => {
  const a = ((e.angle ?? 0) * Math.PI) / 180;
  const dx = x - e.cx;
  const dy = y - e.cy;
  const u = dx * Math.cos(a) + dy * Math.sin(a);
  const v = -dx * Math.sin(a) + dy * Math.cos(a);
  return (u / e.rx) ** 2 + (v / e.ry) ** 2 <= 1;
};

/** The reference: a soft SVG apple with gradients, nothing like pixels. */
function appleReference(): string {
  const { body, leaf, stem, light } = APPLE;
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">',
    '<defs><radialGradient id="ref-apple" cx="' + light.x / 24 + '" cy="' + light.y / 24 + '" r="0.55">',
    `<stop offset="0" stop-color="${S.orange}"/><stop offset="0.45" stop-color="${S.red}"/><stop offset="1" stop-color="${S.plum}"/>`,
    '</radialGradient></defs>',
    `<rect x="${stem.x}" y="${stem.y}" width="${stem.w}" height="${stem.h}" rx="0.6" fill="${S.plum}"/>`,
    `<ellipse cx="${leaf.cx}" cy="${leaf.cy}" rx="${leaf.rx}" ry="${leaf.ry}" transform="rotate(${leaf.angle} ${leaf.cx} ${leaf.cy})" fill="${S.green}"/>`,
    `<ellipse cx="${body.cx}" cy="${body.cy}" rx="${body.rx}" ry="${body.ry}" fill="url(#ref-apple)"/>`,
    '</svg>',
  ].join('');
}

/** The apple traced at 24×24: the outline first, around the shape, then the fill, row by row. */
function trace(): { animation: PixelAnimation; reference: string } {
  const { body, leaf, stem, light } = APPLE;
  const n = 24;
  const t = new Timeline(n, n);
  const shape = (x: number, y: number): string | null => {
    const px = x + 0.5;
    const py = y + 0.5;
    if (inEllipse(body, px, py)) {
      const d = Math.hypot(px - light.x, py - light.y) / 11;
      if (Math.hypot(px - light.x, py - light.y) < 1.3) return S.white;
      return d < 0.35 ? S.orange : d < 0.8 ? S.red : S.plum;
    }
    if (inEllipse(leaf, px, py)) return py < leaf.cy - 0.2 ? S.lime : S.green;
    if (px >= stem.x && px <= stem.x + stem.w + 0.3 && py >= stem.y && py <= stem.y + stem.h) return S.plum;
    return null;
  };
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < n && y < n && shape(x, y) !== null;
  const outline: Point[] = [];
  const fill: Point[] = [];
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      if (!inside(x, y)) continue;
      const edge = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([dx, dy]) => !inside(x + dx, y + dy));
      (edge ? outline : fill).push({ x, y });
    }
  // Around the shape like a pen would go, starting at the top.
  const angle = (p: Point) => (Math.atan2(p.y + 0.5 - 12, p.x + 0.5 - 12) + Math.PI * 2.5) % (Math.PI * 2);
  outline.sort((a, b) => angle(a) - angle(b));
  let time = 500;
  for (const p of outline) {
    t.at(time, p.x, p.y, S.ink);
    time += 30;
  }
  time += 300;
  for (const p of fill) {
    t.at(time, p.x, p.y, shape(p.x, p.y));
    time += 9;
  }
  // The hold leaves time for the reference to be hidden, and the apple to be seen alone.
  return { animation: t.done(3800, 0.5), reference: appleReference() };
}

// ---- Layers: a scene in three layers ------------------------------------------------------------

const BALLOON = [
  '...####...',
  '..#oooo#..',
  '.#oyyoor#.',
  '#oyyooorr#',
  '#ooooooor#',
  '#ooooooor#',
  '.#ooooor#.',
  '..#oorr#..',
  '...#rr#...',
  '....##....',
  '...#..#...',
  '...#bb#...',
  '...####...',
];

/** Each layer as its own transparent SVG: what the page moves and hides, like the editor would. */
function layers() {
  const w = 96;
  const h = 64;
  const { color, isCity } = duskCity(w, 40);
  const svg = (keep: (x: number, y: number) => boolean) => {
    const pixels = new Uint32Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) if (keep(x, y)) pixels[y * w + x] = fromHex(color(x, y))!;
    return toSvg(pixels, w, h, renderGeometry(w, h, 1, 0));
  };
  const bw = BALLOON[0].length;
  const bh = BALLOON.length;
  const tones: Record<string, string> = {
    '#': NIGHT.block,
    o: DUSK[9],
    y: DUSK[11],
    r: DUSK[6],
    b: NIGHT.wall,
  };
  const balloon = new Uint32Array(bw * bh);
  BALLOON.forEach((row, y) =>
    [...row].forEach((ch, x) => ch !== '.' && (balloon[y * bw + x] = fromHex(tones[ch])!)),
  );
  return {
    w,
    h,
    sky: svg((x, y) => !isCity(x, y)),
    city: svg(isCity),
    balloon: { svg: toSvg(balloon, bw, bh, renderGeometry(bw, bh, 1, 0)), w: bw, h: bh },
  };
}

// ---- Rework: Jumble along an edge ------------------------------------------------------------

/** Foliage against a dusk sky; the Jumble brush runs along the edge and swaps pixels as it goes. */
function jumble(): PixelAnimation {
  const w = 40;
  const h = 18;
  const edge = 8;
  const t = new Timeline(w, h);
  const specks = seeded(5);
  const pixels: string[] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const c =
        y < 4
          ? DUSK[10]
          : y < edge
            ? DUSK[9]
            : specks() < 0.12
              ? '#964fab'
              : y > 13
                ? NIGHT.block
                : NIGHT.wall;
      pixels.push(c);
      t.base(x, y, c);
    }
  const random = seeded(7);
  const size = 4;
  const swaps = Math.round(size * size * 0.15);
  let time = 500;
  // The Jumble tool's own swaps: random pairs inside the brush, as it goes left to right, twice.
  for (let pass = 0; pass < 2; pass++)
    for (let px = 0; px < w; px++) {
      for (let k = 0; k < swaps; k++) {
        const ax = px - 2 + Math.floor(random() * size);
        const ay = edge - 2 + Math.floor(random() * size);
        const bx = px - 2 + Math.floor(random() * size);
        const by = edge - 2 + Math.floor(random() * size);
        if ([ax, bx].some((v) => v < 0 || v >= w)) continue;
        const a = pixels[ay * w + ax];
        const b = pixels[by * w + bx];
        if (a === b) continue;
        pixels[ay * w + ax] = b;
        pixels[by * w + bx] = a;
        t.at(time, ax, ay, b);
        t.at(time, bx, by, a);
      }
      time += 55;
    }
  return t.done(2400, 0.4);
}

// ---- Shapes: an outline that lifts a sprite off its background -------------------------------

const MUSHROOM = [
  '....RRRRRR....',
  '..RRWWRRRRRR..',
  '.RRWWWRRRWWRR.',
  '.RRRWRRRRWWWR.',
  'RRRRRRRRRRRRRR',
  'RRWWRRRRRRRDRR',
  'DRWWRRRRRRDDRD',
  '.DDDRRRRRRDDD.',
  '....CCCCCC....',
  '...CCCCCCCC...',
  '...CcCCCCCC...',
  '...CcCCCCCC...',
  '....cCCCCC....',
];

// ---- Components: draw once, every copy follows -------------------------------------------------

const POTION = [
  '...KKK...',
  '...KWK...',
  '...KKK...',
  '..K...K..',
  '.K.....K.',
  'K.......K',
  'K.......K',
  'K.......K',
  'K.......K',
  '.K.....K.',
  '..KKKKK..',
];
/** Where the component and its three instances sit, a sprite and a gap apart. */
export const POTION_SLOTS = [1, 13, 25, 37];

/**
 * A potion and three instances of it: the bucket fills the component, and the copies fill along,
 * row by row, then a glint lands on all of them. What a component does, in one picture.
 */
function components(): PixelAnimation {
  const w = 48;
  const h = 13;
  const t = new Timeline(w, h);
  t.tool = 'bucket';
  const top = 1;
  for (const ox of POTION_SLOTS)
    POTION.forEach((row, y) =>
      [...row].forEach((ch, x) => {
        // A cork on top, a light glass outline that reads on the dark frame.
        if (ch === 'K') t.base(ox + x, top + y, y < 3 ? S.orange : S.silver);
        if (ch === 'W') t.base(ox + x, top + y, S.yellow);
      }),
    );
  // The inside of the bottle, by row from the bottom.
  const rows: Point[][] = [];
  for (let y = POTION.length - 1; y >= 3; y--) {
    const row = POTION[y];
    const left = row.indexOf('K');
    const right = row.lastIndexOf('K');
    const inside: Point[] = [];
    for (let x = left + 1; x < right; x++) if (row[x] === '.') inside.push({ x, y });
    if (inside.length) rows.push(inside);
  }
  const m = POTION_SLOTS[0];
  t.point(150, 20, 12);
  t.point(560, m + 4.5, top + 8.5);
  let time = 700;
  for (const row of rows) {
    for (const ox of POTION_SLOTS) for (const p of row) t.at(time, ox + p.x, top + p.y, S.pink);
    time += 130;
  }
  // A glint, drawn once with the pencil: every instance gets it.
  t.point(time + 200, m + 3.5, top + 5.5);
  for (const ox of POTION_SLOTS) {
    t.at(time + 450, ox + 3, top + 5, S.white);
    t.at(time + 600, ox + 3, top + 6, S.white);
  }
  t.point(time + 900, m + 6, top + 11);
  return t.done(2400, 0.4);
}

/** When the outline panel changes, in ms: shared with the page, which plays the panel along. */
export const OUTLINE_STEPS = { tab: 900, square: 2200, round: 3500, apply: 4700, end: 6600 };

/** A mushroom on a dusk sky: its cap gets lost in the pink, until the Outline panel goes around it. */
function outline(): PixelAnimation {
  const w = 24;
  const h = 19;
  const t = new Timeline(w, h);
  const ox = 5;
  const oy = 3;
  const tones: Record<string, string> = {
    R: '#d64560',
    D: '#9c2f55',
    W: '#fff4e0',
    C: '#f6dcc0',
    c: '#d9b294',
  };
  const sprite = new Uint32Array(w * h);
  MUSHROOM.forEach((row, y) =>
    [...row].forEach((ch, x) => ch !== '.' && (sprite[(y + oy) * w + x + ox] = fromHex(tones[ch])!)),
  );
  const sky = (y: number) => DUSK[Math.min(DUSK.length - 1, 5 + Math.floor((y / h) * 6))];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const c = sprite[y * w + x];
      t.base(x, y, c ? toHex(c) : sky(y));
    }
  // The editor's own outline, as its panel previews it: round corners first (the default),
  // then square corners, then round again. Each change lands all at once, like the live preview.
  const ink = '#2b1d3f';
  const around = (corners: boolean) =>
    outlinePixels(sprite, w, { x: 0, y: 0, w, h }, { place: 'outside', corners, color: fromHex(ink)! });
  const round = around(false);
  const square = around(true);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (sprite[i]) continue;
      if (round[i]) t.at(OUTLINE_STEPS.tab, x, y, ink);
      else if (square[i]) {
        t.at(OUTLINE_STEPS.square, x, y, ink);
        t.at(OUTLINE_STEPS.round, x, y, sky(y));
      }
    }
  return t.done(OUTLINE_STEPS.end - OUTLINE_STEPS.round, 0.3);
}

// ---- Isometric: a courtyard, built volume by volume ---------------------------------------------

/**
 * A little courtyard drawn with the editor's own volume tools, on the isometric grid: a floor tile,
 * stone stairs, a bevelled crate, a log lying down and a pillar. Each volume rises from its base,
 * row by row, the way it lands when you let go of the drag.
 */
function isometric(): PixelAnimation {
  const w = 128;
  const h = 84;
  const e = new Editor();
  e.newFile(w, h, 'Courtyard');
  e.setIsoGrid(16);
  const layer = () => e.getState().doc.layers[0].pixels;
  // Each volume: its options, its color, and its drag; what it adds is a stage of the animation.
  const stages: Uint32Array[] = [];
  const volume = (tool: ToolId, color: number, a: Point, z: Point, opts: Partial<ToolOptions>) => {
    e.setTool('pencil');
    for (const [k, v] of Object.entries(opts)) e.setOption(k as keyof ToolOptions, v as never);
    e.setColor('primary', color);
    e.setTool(tool);
    e.beginStroke(a, false, { shift: false });
    e.moveStroke(z, { shift: false });
    e.endStroke();
    stages.push(new Uint32Array(layer()));
  };
  const plain = {
    boxOutline: true,
    boxFaces: null,
    boxEdges: false,
    boxBevelTop: false,
    boxBevelSides: false,
  };
  volume('rect', pack(106, 168, 79), { x: 64, y: 22 }, { x: 64, y: 78 }, { plane: 'ground', filled: true });
  volume(
    'ramp',
    pack(170, 164, 150),
    { x: 48, y: 10 },
    { x: 48, y: 34 },
    {
      ...plain,
      boxHeight: 16,
      rampDirection: 'nw',
      rampSteps: 4,
    },
  );
  volume(
    'box',
    pack(196, 140, 84),
    { x: 80, y: 30 },
    { x: 80, y: 46 },
    {
      ...plain,
      boxHeight: 12,
      boxBevelTop: true,
      boxBevelSides: true,
    },
  );
  volume(
    'cylinder',
    pack(150, 96, 56),
    { x: 40, y: 48 },
    { x: 46, y: 60 },
    {
      ...plain,
      cylinderAxis: 'left',
      boxHeight: 8,
    },
  );
  volume(
    'cylinder',
    pack(160, 164, 176),
    { x: 84, y: 52 },
    { x: 95, y: 57 },
    {
      ...plain,
      cylinderAxis: 'up',
      boxHeight: 16,
      boxEdges: true,
    },
  );
  const t = new Timeline(w, h);
  const hex = (c: number) => (c >>> 24 ? toHex(c) : null);
  let time = 400;
  let before = new Uint32Array(w * h);
  for (const after of stages) {
    // The pixels this volume changed, from its lowest row up.
    const changed: number[] = [];
    for (let i = 0; i < after.length; i++) if (after[i] !== before[i]) changed.push(i);
    const rows = new Map<number, number[]>();
    for (const i of changed) {
      const y = Math.floor(i / w);
      rows.set(y, [...(rows.get(y) ?? []), i]);
    }
    for (const y of [...rows.keys()].sort((a, b) => b - a)) {
      for (const i of rows.get(y)!) t.at(time, i % w, y, hex(after[i]));
      time += 22;
    }
    time += 450;
    before = after;
  }
  // The courtyard stays a while, then goes away all at once and the loop starts over.
  const end = time + 2600;
  for (let i = 0; i < before.length; i++) if (before[i] >>> 24) t.at(end, i % w, Math.floor(i / w), null);
  return t.done(500, 0.4, time);
}

// ---- Boards: one scene, four seasons ------------------------------------------------------------

/** A tree on a hill: what each pixel of the board is, colored by season. */
type Part = 'sky' | 'hill' | 'hillLit' | 'trunk' | 'leaf' | 'leafLit' | 'leafDark' | 'bloom' | 'snow';

const SEASONS: Record<'spring' | 'autumn' | 'winter' | 'night', Record<Part, string>> = {
  spring: {
    sky: '#a6dcf5',
    hill: S.green,
    hillLit: S.lime,
    trunk: '#6b4226',
    leaf: S.green,
    leafLit: S.lime,
    leafDark: S.teal,
    bloom: '#ffb3d1',
    snow: S.white,
  },
  autumn: {
    sky: '#f7d9a8',
    hill: '#b8863b',
    hillLit: '#d9ae5a',
    trunk: '#6b4226',
    leaf: S.orange,
    leafLit: S.yellow,
    leafDark: S.red,
    bloom: S.red,
    snow: S.white,
  },
  winter: {
    sky: '#cfdde8',
    hill: '#e9eff4',
    hillLit: S.white,
    trunk: '#5a3a24',
    leaf: '#cfdde8',
    leafLit: '#cfdde8',
    leafDark: '#cfdde8',
    bloom: '#cfdde8',
    snow: S.white,
  },
  night: {
    sky: '#1f1b5c',
    hill: '#1d4a4f',
    hillLit: S.teal,
    trunk: '#2a1a12',
    leaf: '#22594a',
    leafLit: '#3f8f68',
    leafDark: '#183b3a',
    bloom: '#22594a',
    snow: S.white,
  },
};

/** The board's size, and its tree: a crown, a trunk, and the branches that show in winter. */
const BW = 32;
const BH = 24;
const BRANCHES: [number, number, number, number][] = [
  [16, 12, 10, 5],
  [16, 11, 22, 4],
  [16, 10, 16, 2],
  [12, 7, 9, 8],
  [20, 6, 24, 7],
];

/** The scene, pixel by pixel: in leaf (spring, autumn, night) or bare with snow (winter). */
function treeScene(bare: boolean, random: () => number): Part[] {
  const parts: Part[] = [];
  for (let y = 0; y < BH; y++)
    for (let x = 0; x < BW; x++) {
      const crown = Math.hypot((x - 16) / 8.5, (y - 7) / 5.8) <= 1;
      const hillTop = 19 - Math.round(2.5 * Math.cos((x - 16) / 10));
      let p: Part = 'sky';
      if (y >= hillTop) p = y === hillTop ? 'hillLit' : 'hill';
      else if (crown && !bare) {
        // Lit from the top left, shaded to the bottom right, a few blossoms.
        const side = x - 16 + (y - 7) * 1.3;
        p = side < -6 ? 'leafLit' : side > 5 ? 'leafDark' : 'leaf';
        if (random() < 0.08) p = 'bloom';
      } else if (x >= 15 && x <= 16 && y > 8) p = 'trunk';
      parts.push(p);
    }
  if (bare) {
    for (const [x0, y0, x1, y1] of BRANCHES)
      line(x0, y0, x1, y1, (x, y) => {
        parts[y * BW + x] = 'trunk';
        if (y > 0 && parts[(y - 1) * BW + x] === 'sky') parts[(y - 1) * BW + x] = 'snow';
      });
  }
  return parts;
}

/**
 * Several boards in one file: a tree drawn on the first board, then the board duplicated three
 * times beside and under it, each copy turned to another season, the way you'd do it in Baipix.
 */
function boards(): PixelAnimation {
  const gap = 6;
  const w = BW * 2 + gap;
  const h = BH * 2 + gap;
  const random = seeded(11);
  const leafy = treeScene(false, random);
  const bare = treeScene(true, seeded(11));
  const t = new Timeline(w, h);
  const origin = [
    [0, 0],
    [BW + gap, 0],
    [0, BH + gap],
    [BW + gap, BH + gap],
  ];
  const put = (time: number, board: number, i: number, hex: string | null) =>
    t.at(time, origin[board][0] + (i % BW), origin[board][1] + Math.floor(i / BW), hex);
  const isTree = (p: Part) => p !== 'sky' && p !== 'hill' && p !== 'hillLit';
  let time = 300;
  // The first board: the sky and the hill fill in, then the tree is drawn pixel by pixel.
  leafy.forEach((p, i) => {
    if (!isTree(p)) put(time + Math.floor(i / BW) * 18, 0, i, SEASONS.spring[p]);
  });
  time += BH * 18 + 200;
  const tree = leafy
    .map((p, i) => ({ p, i, k: (p === 'trunk' ? 0 : 1) + random() * 0.9 }))
    .filter(({ p }) => isTree(p))
    .sort((a, b) => a.k - b.k);
  for (const { p, i } of tree) {
    put(time, 0, i, SEASONS.spring[p]);
    time += 8;
  }
  time += 600;
  // Each copy lands whole, like a duplicate, then turns to its season from the top down.
  const seasons: [number, keyof typeof SEASONS, Part[]][] = [
    [1, 'autumn', leafy],
    [2, 'winter', bare],
    [3, 'night', leafy],
  ];
  for (const [board, season, parts] of seasons) {
    leafy.forEach((p, i) => put(time, board, i, SEASONS.spring[p]));
    time += 500;
    const order = parts
      .map((p, i) => ({ p, i, k: Math.floor(i / BW) + random() * 6 }))
      .filter(({ p, i }) => SEASONS[season][p] !== SEASONS.spring[leafy[i]])
      .sort((a, b) => a.k - b.k);
    order.forEach(({ p, i }, n) => put(time + n * 4, board, i, SEASONS[season][p]));
    time += order.length * 4 + 300;
    // Stars come out at night.
    if (season === 'night')
      for (let n = 0; n < 12; n++) {
        const i = Math.floor(random() * BW * 9);
        if (parts[i] !== 'sky') continue;
        put(time, board, i, n % 3 ? '#8f8fd6' : S.white);
        time += 110;
      }
    time += 500;
  }
  const still = time;
  // A while to look, then the boards go, last first, and the loop starts over.
  time += 2800;
  for (let board = 3; board >= 0; board--) {
    leafy.forEach((p, i) => put(time, board, i, null));
    time += 160;
  }
  return t.done(500, 0.35, still);
}

export const animations = {
  outline: outline(),
  jumble: jumble(),
  layers: layers(),
  trace: trace(),
  hero: hero(),
  pencil: pencil(),
  bucket: bucket(),
  spray: spray(),
  stamp: stamp(),
  pressure: pressure(),
  outlinePaint: outlinePaint(),
  gradient: gradient(),
  components: components(),
  symmetry: symmetry(),
  tiles: tiles(),
  isometric: isometric(),
  boards: boards(),
};
