import { describe, expect, it } from 'vitest';
import { pack } from '../src/engine/color';
import { createDocument, createLayer } from '../src/engine/document';
import { cssSpriteStripOf } from '../src/engine/export/animatedCss';
import {
  CODE_EXTENSIONS,
  CODE_LANGUAGES,
  className,
  codeOf,
  colorName,
  componentName,
  namedColors,
  type CodeInput,
} from '../src/engine/export/code';
import { renderGeometry, toSvg } from '../src/engine/export/svg';

const INK = pack(26, 28, 44);
const RED = pack(228, 59, 68);
const _ = 0;
// A 3 × 2 drawing: ink on top, red under it, one empty pixel.
const pixels = Uint32Array.from([INK, INK, INK, RED, RED, _]);
const flatSvg = toSvg(pixels, 3, 2, renderGeometry(3, 2, 1, 0));
const input: CodeInput = { name: 'My knight 2', width: 3, height: 2, pixels, svg: flatSvg, flatSvg };

describe('code export', () => {
  it('keeps the supported languages and file extensions aligned', () => {
    expect(CODE_LANGUAGES).toEqual(['react', 'svg', 'css', 'json', 'ascii']);
    expect(Object.keys(CODE_EXTENSIONS)).toEqual(CODE_LANGUAGES);
    expect(CODE_EXTENSIONS).toEqual({ react: 'tsx', svg: 'svg', css: 'css', json: 'json', ascii: 'txt' });
  });

  it('names colors plainly, most used first, without twins', () => {
    expect(colorName(INK)).toBe('ink');
    expect(colorName(pack(255, 255, 255))).toBe('paper');
    expect(colorName(RED)).toBe('red');
    expect(colorName(pack(59, 93, 201))).toBe('blue');
    expect(namedColors(pixels).map((c) => c.name)).toEqual(['ink', 'red']);
    const twins = namedColors(Uint32Array.from([RED, pack(230, 60, 70)]));
    expect(twins.map((c) => c.name)).toEqual(['red', 'red-2']);
  });

  it('keeps transparent pixels out and preserves first-seen order for ties', () => {
    const first = pack(220, 40, 40);
    const second = pack(40, 40, 220);

    expect(namedColors(Uint32Array.from([0, first, second]))).toEqual([
      { name: 'red', color: first },
      { name: 'blue', color: second },
    ]);
  });

  it('names neutral and light or dark colors consistently', () => {
    expect(colorName(pack(50, 50, 50))).toBe('dark-gray');
    expect(colorName(pack(128, 128, 128))).toBe('gray');
    expect(colorName(pack(220, 220, 220))).toBe('light-gray');
    expect(colorName(pack(20, 180, 40))).toBe('green');
    expect(colorName(pack(20, 30, 100))).toBe('dark-blue');
    expect(colorName(pack(150, 210, 250))).toBe('light-sky');
  });

  it('names the full hue palette', () => {
    const hues = [
      [pack(255, 128, 0), 'orange'],
      [pack(240, 255, 0), 'yellow'],
      [pack(128, 255, 0), 'lime'],
      [pack(0, 255, 128), 'teal'],
      [pack(0, 255, 255), 'cyan'],
      [pack(0, 128, 255), 'sky'],
      [pack(128, 0, 255), 'violet'],
      [pack(180, 0, 255), 'purple'],
      [pack(255, 0, 128), 'pink'],
    ] as const;

    for (const [color, name] of hues) expect(colorName(color)).toBe(name);
  });

  it('keeps the lightness thresholds stable', () => {
    expect(colorName(pack(255, 255, 255))).toBe('paper');
    expect(colorName(pack(230, 230, 230))).toBe('light-gray');
    expect(colorName(pack(76, 76, 76))).toBe('dark-gray');
    expect(colorName(pack(255, 150, 150))).toBe('light-red');
    expect(colorName(pack(100, 0, 0))).toBe('dark-red');
  });

  it('makes names fit for a component and a class', () => {
    expect(componentName('My knight 2')).toBe('MyKnight2');
    expect(componentName('2 tiles')).toBe('Sprite2Tiles');
    expect(componentName('')).toBe('Sprite');
    expect(className('My knight 2')).toBe('my-knight-2');
    expect(className('Été 2026')).toBe('ete-2026');
    expect(className('')).toBe('sprite');
    expect(componentName('---')).toBe('Sprite');
    expect(className(' 2_tiles ')).toBe('sprite-2-tiles');
  });

  it('writes a React component that takes its props', () => {
    const code = codeOf('react', input);
    expect(code).toContain('export function MyKnight2(props: SVGProps<SVGSVGElement>)');
    expect(code).toContain('shapeRendering="crispEdges" {...props}>');
    expect(code).not.toContain('shape-rendering');
    expect(code).not.toContain('xmlns');
    expect(code).toContain('<path fill="#1a1c2c"');
  });

  it('converts SVG attributes and self-closing tags to JSX', () => {
    const code = codeOf('react', {
      ...input,
      flatSvg:
        '<svg xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges"><path fill-opacity="0.5"/></svg>',
    });

    expect(code).toContain('shapeRendering="crispEdges"');
    expect(code).toContain('<path fillOpacity="0.5" />');
    expect(code).not.toContain('xmlns=');
  });

  it('writes CSS with a background image and the colors as properties', () => {
    const code = codeOf('css', input);
    expect(code).toContain('--my-knight-2-ink: #1a1c2c;');
    expect(code).toContain('.my-knight-2 {');
    expect(code).toContain('width: 3px;');
    expect(code).toMatch(/url\("data:image\/svg\+xml,%3Csvg /);
    expect(code).not.toMatch(/url\("[^"]*[#<>]/);
  });

  it('uses input dimensions when the flat SVG has no explicit size', () => {
    const code = codeOf('css', {
      ...input,
      width: 7,
      height: 5,
      flatSvg: '<svg viewBox="0 0 7 5"></svg>',
    });

    expect(code).toContain('width: 7px;');
    expect(code).toContain('height: 5px;');
  });

  it('escapes data URL delimiters and removes line breaks', () => {
    const code = codeOf('css', {
      ...input,
      flatSvg: '<svg width="1" height="1">\n<path d="M0%0{1}" fill="#fff"/>\n</svg>',
    });

    expect(code).toContain('%25');
    expect(code).toContain('%23');
    expect(code).toContain('%7B');
    expect(code).toContain('%7D');
    expect(code).not.toContain('\n<path');
  });

  it('preserves alpha in generated color values and escapes JSON names', () => {
    const color = pack(1, 2, 3, 128);
    const named = { ...input, name: 'A "quoted" sprite', pixels: Uint32Array.from([color]) };

    expect(codeOf('css', named)).toContain('#01020380');

    expect(JSON.parse(codeOf('json', named)).name).toBe('A "quoted" sprite');
    expect(JSON.parse(codeOf('json', named)).colors).toEqual([{ name: 'ink', value: '#01020380' }]);
  });

  it('writes JSON that parses, with the pixels as color numbers', () => {
    const data = JSON.parse(codeOf('json', input));
    expect(data.width).toBe(3);
    expect(data.colors).toEqual([
      { name: 'ink', value: '#1a1c2c' },
      { name: 'red', value: '#e43b44' },
    ]);
    expect(data.pixels).toEqual([
      [1, 1, 1],
      [2, 2, 0],
    ]);
  });

  it('writes an empty JSON drawing with no colors or rows', () => {
    const data = JSON.parse(codeOf('json', { ...input, width: 0, height: 0, pixels: new Uint32Array() }));

    expect(data.colors).toEqual([]);
    expect(data.pixels).toEqual([]);
  });

  it('uses the declared dimensions when the pixel buffer is shorter', () => {
    const data = JSON.parse(codeOf('json', { ...input, width: 2, height: 1, pixels: new Uint32Array() }));

    expect(data.pixels).toEqual([[0, 0]]);
  });

  it('draws the sprite in characters, with a legend', () => {
    const code = codeOf('ascii', input);
    expect(code).toContain('# #1a1c2c ink');
    expect(code).toContain('@ #e43b44 red');
    expect(code.trim().split('\n').slice(-2)).toEqual(['###', '@@.']);
  });

  it('uses the final glyph for colors beyond the legend capacity', () => {
    const pixels = Uint32Array.from({ length: 80 }, (_, i) => pack(i + 1, i * 3, i * 5));
    const code = codeOf('ascii', { ...input, width: 80, height: 1, pixels });

    expect(code.trim().split('\n').at(-1)).toHaveLength(80);
    expect(code.trim().split('\n').at(-1)?.at(-1)).toBe('9');
  });

  it('renders transparent pixels as dots across multiple rows', () => {
    const code = codeOf('ascii', { ...input, pixels: Uint32Array.from([0, RED, 0, RED, 0, 0]) });

    expect(code.trim().split('\n').slice(-2)).toEqual(['.#.', '#..']);
  });

  it('gives the SVG as it is', () => {
    expect(codeOf('svg', { ...input, svg: '<svg/>' })).toBe('<svg/>');
  });
});

/** A 2×2 document with three frames: one pixel per frame, each in a different color. */
function animatedDoc() {
  const BLUE = pack(59, 93, 201);

  const doc = createDocument('Car', 2, 2);
  doc.render = { pixelSize: 4, gap: 0 };

  // The last frame lasts twice as long
  doc.activeFrame = 0;
  doc.frames = [
    { id: 'f1', duration: 100 },
    { id: 'f2', duration: 100 },
    { id: 'f3', duration: 200 },
  ];

  // The first frame lives in `pixels`, so its cel is null
  doc.layers[0].pixels = Uint32Array.from([RED, 0, 0, 0]);
  doc.layers[0].cels = [
    null,
    { pixels: Uint32Array.from([0, BLUE, 0, 0]) },
    { pixels: Uint32Array.from([0, 0, 0, INK]) },
  ];

  return doc;
}

describe('animated CSS export', () => {
  it('returns undefined for a single-frame board so static CSS stays unchanged', () => {
    const doc = createDocument('Static', 2, 2);

    expect(cssSpriteStripOf(doc)).toBeUndefined();
    expect(codeOf('css', input)).not.toContain('@keyframes');
    expect(codeOf('css', input)).not.toContain('animation:');
  });

  it('builds a horizontal SVG strip with every frame side by side', () => {
    const doc = animatedDoc();
    const strip = cssSpriteStripOf(doc);

    expect(strip).toBeDefined();
    expect(strip?.width).toBe(8);
    expect(strip?.height).toBe(8);
    expect(strip?.frameCount).toBe(3);
    expect(strip?.durations).toEqual([100, 100, 200]);
    expect(strip?.stripSvg).toContain('width="24" height="8"');
    expect(strip?.stripSvg).toContain('viewBox="0 0 24 8"');
    expect(strip?.stripSvg).toContain('transform="translate(8, 0)"');
    expect(strip?.stripSvg).toContain('transform="translate(16, 0)"');
  });

  it('generates keyframes with per-frame durations, no tweening and reduced motion', () => {
    const doc = animatedDoc();
    const animation = cssSpriteStripOf(doc);
    const code = codeOf('css', {
      name: doc.name,
      width: doc.width,
      height: doc.height,
      pixels: doc.layers[0].pixels,
      svg: '',
      flatSvg: '',
      animation,
    });

    expect(code).toContain('/* Car, 2 × 2 pixels, 3 frames, drawn in Baipix. */');
    expect(code).toContain('--car-red: #e43b44;');
    expect(code).toContain('--car-blue: #3b5dc9;');
    expect(code).toContain('--car-ink: #1a1c2c;');
    expect(code).toContain('background: url("data:image/svg+xml,');
    expect(code).toContain('no-repeat 0 0 / 300% 100%;');
    expect(code).toContain('image-rendering: pixelated;');
    expect(code).toContain('animation: car-play 0.4s steps(1, end) infinite;');
    expect(code).toContain('0% { background-position-x: 0%; }');
    expect(code).toContain('25% { background-position-x: 50%; }');
    expect(code).toContain('50% { background-position-x: 100%; }');
    expect(code).toContain('100% { background-position-x: 0%; }');
    expect(code).toContain('@media (prefers-reduced-motion: reduce)');
    expect(code).toContain('animation: none;');
  });

  it('respects includeBackground and excludes other layers when onlyLayer is set', () => {
    const GREEN = pack(0, 200, 80);
    const YELLOW = pack(240, 220, 0);
    const doc = animatedDoc();
    doc.background = pack(10, 20, 30);

    const extra = createLayer('extra', 2, 2);
    extra.pixels = Uint32Array.from([0, 0, GREEN, 0]);
    extra.cels = [
      null,
      { pixels: Uint32Array.from([0, 0, YELLOW, 0]) },
      { pixels: Uint32Array.from([0, 0, 0, 0]) },
    ];
    doc.layers.push(extra);

    const withBg = cssSpriteStripOf(doc, { includeBackground: true });
    expect(withBg?.stripSvg).toContain('<rect width="24" height="8" fill="#0a141e"/>');
    expect(withBg?.stripSvg).toContain('#00c850');
    expect(withBg?.colorCounts.has(GREEN)).toBe(true);
    expect(withBg?.colorCounts.has(YELLOW)).toBe(true);

    const onlyActive = cssSpriteStripOf(doc, { includeBackground: true, onlyLayer: doc.layers[0] });
    expect(onlyActive?.stripSvg).not.toContain('fill="#0a141e"');
    expect(onlyActive?.stripSvg).not.toContain('#00c850');
    expect(onlyActive?.stripSvg).not.toContain('#f0dc00');
    expect(onlyActive?.colorCounts.has(GREEN)).toBe(false);
    expect(onlyActive?.colorCounts.has(YELLOW)).toBe(false);
  });
});
