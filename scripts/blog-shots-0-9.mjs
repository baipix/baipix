// The 0.9 blog post's pictures: node scripts/blog-shots-0-9.mjs (ONLY=name,name for some).
// Starts the dev server, opens the editor with Playwright (touch emulation for the tablet
// shots) in dark and light (?screenshot=…), and writes site/public/blog/0-9/<name>-<theme>.webp.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const require = createRequire(`${root}package.json`);
const { chromium } = require('playwright');
const sharp = createRequire(`${root}site/package.json`)('sharp');
const out = `${root}site/public/blog/0-9`;
const PORT = 5197;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const FROG = `__ed.addDocuments(ff.fileFromJson(await (await fetch('/site/src/art/frog.baipix')).text()));
  await wait(300);
  __ed.setView('grid', false);
  // No floating preview: on a tablet it would sit over the tool rail.
  ui.uiStore.set((s) => ({ preview: { ...s.preview, open: false } }));
  await wait(300);
  (await import('/src/ui/viewport.ts')).viewport.fit(__ed.getState().doc);`;

const TABLET_LAND = { width: 1180, height: 820, touch: true };
const TABLET_UP = { width: 820, height: 1180, touch: true };

/** The board on the screen, in CSS pixels, with a margin around it. */
const BOARD = (m = 24) => `const c = [...document.querySelectorAll('canvas')].sort((a, b) => b.width - a.width)[0].getBoundingClientRect();
  const vp = (await import('/src/ui/viewport.ts')).viewport;
  const d = __ed.getState().doc;
  const x = c.x + vp.originX / vp.dpr, y = c.y + vp.originY / vp.dpr, z = vp.scale / vp.dpr;
  return { x: x - ${m}, y: y - ${m}, right: x + d.width * z + ${m}, bottom: y + d.height * z + ${m} };`;

/** A stroke with a pen, its pressure going from `from` to `to` along the row. */
const PEN = (y, x0, x1, from, to) => `{
  const n = ${x1} - ${x0};
  __ed.beginStroke({ x: ${x0}, y: ${y} }, false, {}, undefined, { value: ${from}, active: true });
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    __ed.setStrokePressure(${from} + (${to} - ${from}) * t, true);
    __ed.moveStroke({ x: ${x0} + i, y: ${y} }, {});
  }
  __ed.endStroke();
}`;

const SHOTS = [
  // The tablet layout, held sideways: the rail, the short top bar, the options at the bottom.
  { name: 'tablet', device: TABLET_LAND, setup: FROG },
  // Held upright: the palette strip along the bottom, Properties open over the drawing.
  {
    name: 'tablet-upright',
    device: TABLET_UP,
    setup: `${FROG} await wait(300); (await import('/src/ui/viewport.ts')).viewport.fit(__ed.getState().doc); ui.uiStore.set({ sheet: 'right' });`,
  },
  // Pressure: two strokes from a light touch to a heavy one, the second with Dithering on.
  {
    name: 'pressure',
    device: TABLET_LAND,
    setup: `__ed.newFile(64, 22, 'Pressure');
      await wait(200);
      ui.uiStore.set((s) => ({ preview: { ...s.preview, open: false }, stylusPressureDetected: true }));
      __ed.setView('grid', false);
      const dark = location.search.includes('dark');
      __ed.setBackground((dark ? 0xff1c2023 : 0xfff3f8fb) >>> 0, true);
      baipix.setTool('pencil');
      baipix.setColor('#6e56cf', 'primary');
      baipix.setOptions({ size: 6, pressureEnabled: true, dither: false });
      ${PEN(6, 4, 59, 0.02, 1)}
      baipix.setOptions({ dither: true });
      ${PEN(15, 4, 59, 0.02, 1)}
      baipix.setOptions({ dither: false });
      await wait(200);
      (await import('/src/ui/viewport.ts')).viewport.fit(__ed.getState().doc);`,
    area: BOARD(28),
  },
];

const only = process.env.ONLY?.split(',');
const server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' });
const stop = () => server.kill();
process.on('exit', stop);
await sleep(3000);

const browser = await chromium.launch();
for (const shot of SHOTS) {
  if (only && !only.includes(shot.name)) continue;
  for (const theme of ['light', 'dark']) {
    const d = shot.device;
    const context = await browser.newContext({
      viewport: { width: d.width, height: d.height },
      deviceScaleFactor: 2,
      hasTouch: !!d.touch,
      isMobile: !!d.touch,
      colorScheme: theme,
    });
    const page = await context.newPage();
    await page.goto(`http://localhost:${PORT}/?screenshot=${theme}`);
    await sleep(3000);
    await page.evaluate(async () => {
      const el = document.getElementById('root');
      const key = Object.keys(el).find((k) => k.startsWith('__reactContainer'));
      const stack = [el[key]];
      while (stack.length) {
        const f = stack.pop();
        if (!f) continue;
        const v = f.memoizedProps?.editor;
        if (v && typeof v.getState === 'function') {
          window.__ed = v;
          break;
        }
        if (f.child) stack.push(f.child);
        if (f.sibling) stack.push(f.sibling);
      }
      window.ui = await import('/src/ui/uiStore.ts');
      window.wait = (t) => new Promise((r) => setTimeout(r, t));
      window.ff = await import('/src/storage/fileFormat.ts');
    });
    if (shot.setup) await page.evaluate(`(async () => { ${shot.setup} })()`);
    await sleep(800);
    let clip;
    if (shot.area) {
      const b = await page.evaluate(`(async () => { ${shot.area} })()`);
      clip = { x: Math.max(0, b.x), y: Math.max(0, b.y), width: b.right - Math.max(0, b.x), height: b.bottom - Math.max(0, b.y) };
    }
    const png = await page.screenshot({ clip });
    const file = `${out}/${shot.name}-${theme}.webp`;
    await sharp(png).webp({ quality: 88 }).toFile(file);
    console.log(`Wrote ${file}`);
    await context.close();
  }
}
await browser.close();
stop();
