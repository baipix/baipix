// The 0.9 post's Unique tiles animation: node scripts/blog-cards/tiles-anim-0-9.mjs
// Starts the dev server, opens a 40×16 board of sky with the 8×8 grid on, draws a mushroom in one
// tile, copies it into the next tiles, then a grass tile and its copies, a column of sky left so it stays a tile too. The count in the line
// above the board goes up for a new tile and stays put for a copy. Writes tiles-anim-<theme>.webp.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const { chromium } = createRequire(`${root}package.json`)('playwright');
const sharp = createRequire(`${root}site/package.json`)('sharp');
const PORT = 5196;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const SKY = '#c0e6f5';
const K = {
  '.': SKY,
  r: '#e43b44',
  w: '#ffffff',
  s: '#ead4aa',
  o: '#262b44',
  g: '#63c74d',
  d: '#3e8948',
  b: '#b86f50',
  m: '#733e39',
};
const MUSHROOM = [
  '..oooo..',
  '.orrwro.',
  'orwrrrro',
  'orrrrwro',
  '.oooooo.',
  '..osso..',
  '..osso..',
  '..oooo..',
];
const GRASS = [
  'gggggggg',
  'gdggdggd',
  'dbdddbdd',
  'bbmbbbbm',
  'bbbbmbbb',
  'mbbbbbmb',
  'bbbmbbbb',
  'bbbbbbbb',
];
const pixels = (tile, tx, ty, rows = 8) =>
  tile.slice(0, rows).flatMap((row, y) => [...row].map((c, x) => [tx * 8 + x, ty * 8 + y, K[c]]));

const vite = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' });
await sleep(4000);
const browser = await chromium.launch();
for (const theme of ['light', 'dark']) {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
    colorScheme: theme,
  });
  await page.goto(`http://localhost:${PORT}/?screenshot=${theme}`);
  await sleep(1500);
  await page.evaluate(async (sky) => {
    const B = window.baipix,
      E = B.editor;
    B.newFile(40, 16, 'Tiles');
    await new Promise((r) => setTimeout(r, 200));
    const ui = await import('/src/ui/uiStore.ts');
    ui.uiStore.set((s) => ({ preview: { ...s.preview, open: false } }));
    const all = [];
    for (let y = 0; y < 16; y++) for (let x = 0; x < 40; x++) all.push([x, y, sky]);
    B.plot(all);
    E.setView('grid', true);
    await new Promise((r) => setTimeout(r, 200));
    (await import('/src/ui/viewport.ts')).viewport.fit(E.getState().doc);
  }, SKY);
  const skip = page.getByText('Skip the tour');
  if (await skip.count()) await skip.click();
  await sleep(400);
  // The line with the count moved just above the board, and the picture taken around both.
  const clip = await page.evaluate(async () => {
    const c = [...document.querySelectorAll('canvas')]
      .sort((a, b) => b.width - a.width)[0]
      .getBoundingClientRect();
    const vp = (await import('/src/ui/viewport.ts')).viewport;
    const d = window.baipix.editor.getState().doc;
    const z = vp.scale / vp.dpr;
    const x = c.x + vp.originX / vp.dpr,
      y = c.y + vp.originY / vp.dpr,
      w = d.width * z,
      h = d.height * z;
    const pill = document.querySelector('.coordinates');
    const pw = pill.getBoundingClientRect().width;
    Object.assign(pill.style, {
      position: 'fixed',
      left: x + w / 2 - pw / 2 + 'px',
      top: y - 64 + 'px',
      right: 'auto',
      transform: 'none',
    });
    return { x: x - 24, y: y - 84, width: w + 48, height: h + 108 };
  });
  const frames = [];
  const delays = [];
  const shot = async (ms) => {
    await sleep(80);
    // The pill keeps its middle over the board as its text grows.
    await page.evaluate(
      (cx) => {
        const pill = document.querySelector('.coordinates');
        pill.style.left = cx - pill.getBoundingClientRect().width / 2 + 'px';
      },
      clip.x + clip.width / 2,
    );
    frames.push(await page.screenshot({ clip }));
    delays.push(ms);
  };
  const plot = (p) => page.evaluate((pts) => window.baipix.plot(pts), p);
  await shot(1000);
  for (const [tile, ty, copies] of [
    [MUSHROOM, 0, [1, 2, 3]],
    [GRASS, 1, [1, 2, 3]],
  ]) {
    // A new tile, drawn a row at a time: the count goes up.
    for (let r = 1; r <= 8; r++) {
      await plot(pixels(tile, 0, ty, r).slice(pixels(tile, 0, ty, r - 1).length));
      await shot(r === 8 ? 1100 : 90);
    }
    // Its copies: the count stays put.
    for (const tx of copies) {
      await plot(pixels(tile, tx, ty));
      await shot(800);
    }
    await shot(600);
  }
  await shot(1800);
  await page.close();
  const out = `${root}site/public/blog/0-9/tiles-anim-${theme}.webp`;
  const W = Math.round(clip.width * 2);
  const resized = await Promise.all(frames.map((f) => sharp(f).resize(Math.min(W, 1650)).png().toBuffer()));
  const meta = await sharp(resized[0]).metadata();
  await sharp(resized, { join: { animated: true } })
    .webp({ nearLossless: true, quality: 70, loop: 0, delay: delays })
    .toFile(out);
  console.log(`Wrote ${out} (${frames.length} frames, ${meta.width}×${meta.height})`);
}
await browser.close();
vite.kill();
