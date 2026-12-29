// The 0.9 post's Outline as you paint animation: node scripts/blog-cards/outline-anim-0-9.mjs
// Starts the dev server, draws a stone, a bush whose stroke loops back over itself, and a vine with
// Outline as you paint on, a little more at each frame, and writes outline-anim-<theme>.webp: the
// strokes growing on the cover's background, looping after a pause.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const require = createRequire(`${root}package.json`);
const { chromium } = require('playwright');
const sharp = createRequire(`${root}site/package.json`)('sharp');
const PORT = 5198;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const STROKES = [
  {
    color: '#8b9bb4',
    size: 5,
    points: [
      [6, 21],
      [9, 20],
      [13, 20],
      [15, 21],
    ],
  },
  {
    color: '#63c74d',
    size: 4,
    points: [
      [23, 22],
      [23, 16],
      [26, 12],
      [30, 13],
      [31, 17],
      [28, 19],
      [26, 16],
      [29, 10],
      [34, 9],
      [37, 13],
      [37, 19],
      [35, 22],
    ],
  },
  {
    color: '#feae34',
    size: 3,
    points: [
      [46, 23],
      [48, 19],
      [47, 15],
      [49, 11],
      [48, 7],
      [50, 4],
    ],
  },
];

/** The points a pen would pass through, one pixel apart. */
function dense(points) {
  const out = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let k = 1; k <= n; k++)
      out.push([Math.round(x0 + ((x1 - x0) * k) / n), Math.round(y0 + ((y1 - y0) * k) / n)]);
  }
  return out;
}

const vite = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' });
await sleep(4000);
const browser = await chromium.launch();
const W = 1100,
  H = 560,
  PAD = 70;
for (const theme of ['light', 'dark']) {
  const dir = mkdtempSync(`${tmpdir()}/outline-`);
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
    colorScheme: theme,
  });
  await page.goto(`http://localhost:${PORT}/?screenshot=${theme}`);
  await sleep(1500);
  await page.evaluate(async (dark) => {
    const B = window.baipix,
      E = B.editor;
    B.newFile(56, 28, 'Outline');
    await new Promise((r) => setTimeout(r, 200));
    const ui = await import('/src/ui/uiStore.ts');
    ui.uiStore.set((s) => ({ preview: { ...s.preview, open: false } }));
    E.setView('grid', false);
    E.setPalettePreset('endesga32');
    E.setBackground((dark ? 0xff1c2023 : 0xfff3f8fb) >>> 0, true);
    await new Promise((r) => setTimeout(r, 200));
    (await import('/src/ui/viewport.ts')).viewport.fit(E.getState().doc);
  }, theme === 'dark');
  const skip = page.getByText('Skip the tour');
  if (await skip.count()) await skip.click();
  await sleep(400);
  // The board on the screen, in CSS pixels.
  const clip = await page.evaluate(async () => {
    const c = [...document.querySelectorAll('canvas')]
      .sort((a, b) => b.width - a.width)[0]
      .getBoundingClientRect();
    const vp = (await import('/src/ui/viewport.ts')).viewport;
    const d = window.baipix.editor.getState().doc;
    const z = vp.scale / vp.dpr;
    return {
      x: c.x + vp.originX / vp.dpr,
      y: c.y + vp.originY / vp.dpr,
      width: d.width * z,
      height: d.height * z,
    };
  });
  let frame = 0;
  const shot = async () => page.screenshot({ clip, path: `${dir}/f${String(frame++).padStart(4, '0')}.png` });
  await shot();
  for (const s of STROKES) {
    const pts = dense(s.points);
    for (let k = 2; k <= pts.length; k += 2) {
      await page.evaluate(
        ([p, st, again]) => {
          if (again) window.baipix.undo();
          window.baipix.stroke(p, {
            tool: 'pencil',
            color: st.color,
            options: { size: st.size, roundTip: true, outlinePaint: true },
          });
        },
        [pts.slice(0, k), s, k > 2],
      );
      await sleep(30);
      await shot();
    }
    if (pts.length % 2) {
      await page.evaluate(
        ([p, st]) => {
          window.baipix.undo();
          window.baipix.stroke(p, {
            tool: 'pencil',
            color: st.color,
            options: { size: st.size, roundTip: true, outlinePaint: true },
          });
        },
        [pts, s],
      );
      await shot();
    }
    for (let i = 0; i < 6; i++) await shot();
  }
  for (let i = 0; i < 40; i++) await shot();
  await page.close();
  // The card: the cover's background with a few pixels, and the board in the middle with rounded corners.
  const bg = theme === 'dark' ? ['#221d3a', '#1c1d33', '#172232'] : ['#e6defd', '#dfe2fc', '#d8e8fb'];
  const px = theme === 'dark' ? ['#4a3d8f', '#33407a', '#6e56cf'] : ['#c9bdfa', '#ffffff', '#a996f2'];
  const spots = [
    [36, 48],
    [48, 60],
    [1020, 36],
    [1032, 48],
    [60, 480],
    [1040, 470],
    [1052, 482],
    [540, 24],
    [300, 520],
    [800, 516],
  ];
  const scale = (W - PAD * 2) / clip.width;
  const bw = Math.round(clip.width * scale) * 2,
    bh = Math.round(clip.height * scale) * 2;
  const top = Math.round((H * 2 - bh) / 2),
    left = Math.round((W * 2 - bw) / 2);
  const card = await sharp(
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W * 2}" height="${H * 2}">
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg[0]}"/><stop offset=".5" stop-color="${bg[1]}"/><stop offset="1" stop-color="${bg[2]}"/></linearGradient></defs>
      <rect width="100%" height="100%" fill="url(#g)"/>
      ${spots.map(([x, y], i) => `<rect x="${x * 2}" y="${y * 2}" width="24" height="24" fill="${px[i % px.length]}"/>`).join('')}
    </svg>`),
  )
    .png()
    .toBuffer();
  const mask = Buffer.from(
    `<svg width="${bw}" height="${bh}"><rect width="${bw}" height="${bh}" rx="24" fill="#fff"/></svg>`,
  );
  const n = frame;
  for (let i = 0; i < n; i++) {
    const f = `${dir}/f${String(i).padStart(4, '0')}.png`;
    const board = await sharp(f)
      .resize(bw, bh, { kernel: 'nearest' })
      .composite([{ input: mask, blend: 'dest-in' }])
      .png()
      .toBuffer();
    await sharp(card)
      .composite([{ input: board, left, top }])
      .png()
      .toFile(`${dir}/c${String(i).padStart(4, '0')}.png`);
  }
  const out = `${root}site/public/blog/0-9/outline-anim-${theme}.webp`;
  const frames = [];
  for (let i = 0; i < n; i++)
    frames.push(
      await sharp(`${dir}/c${String(i).padStart(4, '0')}.png`)
        .resize(W * 1.5)
        .png()
        .toBuffer(),
    );
  await sharp(frames, { join: { animated: true } })
    .webp({ quality: 82, loop: 0, delay: Array(n).fill(40) })
    .toFile(out);
  console.log(`Wrote ${out} (${n} frames)`);
  rmSync(dir, { recursive: true });
}
await browser.close();
vite.kill();
