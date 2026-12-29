// The 0.9 post's Share picture: node scripts/blog-cards/share-anim-0-9.mjs
// Opens the shared drawing in share-example.txt in the embed viewer, goes through its first boards
// with the arrow, and writes share-anim-<theme>.webp: the viewer on the cover's background, the
// "Share link copied" toast showing first, then the boards one after the other.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const { chromium } = createRequire(`${root}package.json`)('playwright');
const sharp = createRequire(`${root}site/package.json`)('sharp');
const hash = readFileSync(new URL('./share-example.txt', import.meta.url), 'utf8').trim();
const PORT = 5197;
const BOARDS = 6;
const WIDTH = 1100,
  HEIGHT = 640,
  VW = 720,
  VH = 460;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const BG = {
  light: [
    'linear-gradient(135deg, #e6defd 0%, #dfe2fc 50%, #d8e8fb 100%)',
    ['#c9bdfa', '#b9c6f7', '#ffffff', '#a996f2'],
    '#191919',
    '#fff',
  ],
  dark: [
    'linear-gradient(135deg, #221d3a 0%, #1c1d33 50%, #172232 100%)',
    ['#4a3d8f', '#33407a', '#6e56cf', '#2c3d5c'],
    '#f0f0f0',
    '#141414',
  ],
};
const SPOTS = [
  [36, 60],
  [48, 72],
  [96, 300],
  [60, 540],
  [72, 552],
  [1010, 48],
  [1022, 60],
  [1040, 330],
  [1000, 560],
  [1012, 572],
  [300, 600],
  [780, 24],
];

const vite = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' });
await sleep(4000);
const browser = await chromium.launch();
for (const theme of ['light', 'dark']) {
  const viewer = await browser.newPage({
    viewport: { width: VW, height: VH },
    deviceScaleFactor: 2,
    colorScheme: theme,
  });
  await viewer.goto(`http://localhost:${PORT}/?embed=1#share=${hash}`);
  await sleep(2500);
  const next = viewer.getByRole('button', { name: /next board/i });
  const shots = [await viewer.screenshot()];
  await next.hover();
  for (let i = 1; i < BOARDS; i++) {
    await next.click();
    await sleep(500);
    shots.push(await viewer.screenshot());
  }
  await viewer.close();

  const [bg, colors, toastBg, toastInk] = BG[theme];
  const card = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 2 });
  const frames = [];
  const delays = [];
  const left = (WIDTH - VW) / 2,
    top = 110;
  const frame = async (shot, toast, ms) => {
    await card.setContent(`<!doctype html><body style="margin:0;width:${WIDTH}px;height:${HEIGHT}px;overflow:hidden;position:relative;background:${bg};font:14px -apple-system,'Inter',sans-serif">
      <style>i{position:absolute;width:12px;height:12px}</style>
      ${SPOTS.map(([x, y], k) => `<i style="left:${x}px;top:${y}px;background:${colors[k % colors.length]}"></i>`).join('')}
      <img src="data:image/png;base64,${shot.toString('base64')}" style="position:absolute;left:${left}px;top:${top}px;width:${VW}px;height:${VH}px;border-radius:12px;box-shadow:0 12px 40px rgba(40,30,90,${theme === 'dark' ? 0.5 : 0.16})" />
      <div style="position:absolute;left:50%;top:${top - 62}px;transform:translate(-50%,${toast ? 0 : 6}px);opacity:${toast};padding:8px 12px;border-radius:6px;background:${toastBg};color:${toastInk};box-shadow:0 4px 16px rgba(0,0,0,.18)">Share link copied to clipboard.</div>
    </body>`);
    frames.push(await card.screenshot());
    delays.push(ms);
  };
  // The toast fades in over the first board, stays, fades out; then the arrow goes through the boards.
  await frame(shots[0], 0, 500);
  for (const o of [0.33, 0.66]) await frame(shots[0], o, 50);
  await frame(shots[0], 1, 1800);
  for (const o of [0.66, 0.33]) await frame(shots[0], o, 50);
  await frame(shots[0], 0, 700);
  for (const s of shots.slice(1)) await frame(s, 0, 1100);
  await card.close();
  const out = `${root}site/public/blog/0-9/share-anim-${theme}.webp`;
  const resized = await Promise.all(
    frames.map((f) =>
      sharp(f)
        .resize(WIDTH * 1.5)
        .png()
        .toBuffer(),
    ),
  );
  await sharp(resized, { join: { animated: true } })
    .webp({ nearLossless: true, quality: 70, loop: 0, delay: delays })
    .toFile(out);
  console.log(`Wrote ${out} (${frames.length} frames)`);
}
await browser.close();
vite.kill();
