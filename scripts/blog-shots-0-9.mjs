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

const DESKTOP = { width: 1440, height: 900 };
const TABLET_LAND = { width: 1180, height: 820, touch: true };
const PHONE = { width: 390, height: 844, touch: true };
const TABLET_UP = { width: 820, height: 1180, touch: true };

/** The board on the screen, in CSS pixels, with a margin around it. */
const BOARD = (
  m = 24,
) => `const c = [...document.querySelectorAll('canvas')].sort((a, b) => b.width - a.width)[0].getBoundingClientRect();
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
  {
    name: 'tablet',
    device: TABLET_LAND,
    // A small water lily drawn on the pond, and a pen on the screen, its tip on the last pixel.
    setup: `${FROG}
      const lily = [[52, 29, '#f6757a'], [54, 29, '#f6757a'], [53, 28, '#f6757a'], [53, 29, '#feae34'], [52, 30, '#3e8948'], [53, 30, '#63c74d'], [54, 30, '#3e8948'], [55, 30, '#63c74d']];
      baipix.plot(lily);
      baipix.setColor('#f6757a', 'primary');`,
    frame: true,
    pen: `const c = [...document.querySelectorAll('canvas')].sort((a, b) => b.width - a.width)[0].getBoundingClientRect();
      const vp = (await import('/src/ui/viewport.ts')).viewport;
      const z = vp.scale / vp.dpr;
      return { x: c.x + vp.originX / vp.dpr + 54.5 * z, y: c.y + vp.originY / vp.dpr + 28.6 * z };`,
  },
  // Held upright: the palette strip along the bottom, Properties open over the drawing.
  {
    name: 'tablet-upright',
    device: TABLET_UP,
    frame: true,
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
  // The Stamp tool on the frog's pond, its picker of stamps open.
  {
    name: 'stamp',
    device: DESKTOP,
    setup: `${FROG}
      baipix.setTool('stamp');
      // The pond left of the middle, so the picker opens beside it, not over it.
      const vp = (await import('/src/ui/viewport.ts')).viewport;
      vp.zoomTo(7);
      vp.centerOn(55, 18);
      await wait(300);
      document.querySelector('.stamp-picker-button').click();
      await wait(400);
      // The picker beside the pond, its bottom on the options bar's top.
      const board = await (async () => { ${BOARD(0)} })();
      const picker = document.querySelector('.stamp-picker');
      const bar = document.querySelector('.tool-options').getBoundingClientRect();
      const ph = picker.getBoundingClientRect().height;
      Object.assign(picker.style, { position: 'fixed', left: board.right + 24 + 'px', top: Math.min(board.y, bar.top - 12 - ph) + 'px', right: 'auto', bottom: 'auto', transform: 'none' });
      await wait(200);`,
    area: `const b = await (async () => { ${BOARD(16)} })();
      const m = document.querySelector('.stamp-picker').getBoundingClientRect();
      const t = document.querySelector('.tool-options').getBoundingClientRect();
      return { x: Math.min(b.x, m.left, t.left) - 16, y: Math.min(b.y, m.top) - 16, right: Math.max(b.right, m.right, t.right) + 16, bottom: Math.max(b.bottom, t.bottom) + 8 };`,
  },
  // Outline as you paint: a stone and a bush, a few round strokes each, outlined as they went.
  {
    name: 'outline',
    device: DESKTOP,
    setup: `__ed.newFile(56, 28, 'Outline');
      await wait(200);
      ui.uiStore.set((s) => ({ preview: { ...s.preview, open: false } }));
      __ed.setView('grid', false);
      __ed.setPalettePreset('endesga32');
      const dark = location.search.includes('dark');
      __ed.setBackground((dark ? 0xff1c2023 : 0xfff3f8fb) >>> 0, true);
      const o = { tool: 'pencil', options: { size: 6, roundTip: true, outlinePaint: true } };
      // A stone, one short stroke; a bush, one stroke that loops back over itself; a vine.
      baipix.stroke([[6, 21], [9, 20], [13, 20], [15, 21]], { ...o, color: '#8b9bb4', options: { ...o.options, size: 5 } });
      baipix.stroke([[23, 22], [23, 16], [26, 12], [30, 13], [31, 17], [28, 19], [26, 16], [29, 10], [34, 9], [37, 13], [37, 19], [35, 22]], { ...o, color: '#63c74d', options: { ...o.options, size: 4 } });
      baipix.stroke([[46, 23], [48, 19], [47, 15], [49, 11], [48, 7], [50, 4]], { ...o, color: '#feae34', options: { ...o.options, size: 3 } });
      baipix.setOptions({ outlinePaint: false, size: 1, roundTip: false });
      await wait(200);
      (await import('/src/ui/viewport.ts')).viewport.fit(__ed.getState().doc);`,
    area: BOARD(28),
  },
  // Mix: yellow mixed into a blue board, one pass on the top row, two in the middle, three below.
  {
    name: 'mix',
    device: DESKTOP,
    setup: `__ed.newFile(48, 28, 'Mix');
      await wait(200);
      ui.uiStore.set((s) => ({ preview: { ...s.preview, open: false } }));
      __ed.setView('grid', false);
      __ed.setPalettePreset('endesga32');
      const all = [];
      for (let y = 0; y < 28; y++) for (let x = 0; x < 48; x++) all.push([x, y, '#124e89']);
      baipix.plot(all);
      const o = { tool: 'pencil', color: '#fee761', options: { size: 4, roundTip: false, mix: true, mixStrength: 50 } };
      const row = (y) => [[4, y], [43, y]];
      for (const [y, passes] of [[5, 1], [13, 2], [21, 3]]) for (let i = 0; i < passes; i++) baipix.stroke(row(y), o);
      baipix.setOptions({ mix: false, size: 1 });
      await wait(200);
      const vp = (await import('/src/ui/viewport.ts')).viewport;
      vp.fit(__ed.getState().doc);
      await wait(200);
      // How many passes, written left of each row.
      const b = await (async () => { ${BOARD(0)} })();
      const z = (b.right - b.x) / 48;
      for (const [y, text] of [[5, '1 pass'], [13, '2 passes'], [21, '3 passes']]) {
        const l = document.createElement('div');
        l.className = 'shot-label';
        l.textContent = text;
        Object.assign(l.style, { position: 'fixed', zIndex: 9999, right: innerWidth - b.x + 16 + 'px', top: b.y + (y + 0.5) * z + 'px', transform: 'translateY(-50%)', font: '500 15px Inter, system-ui, sans-serif', color: 'var(--text, #888)', whiteSpace: 'nowrap' });
        document.body.append(l);
      }`,
    area: `const b = await (async () => { ${BOARD(0)} })();
      const ls = [...document.querySelectorAll('.shot-label')].map((e) => e.getBoundingClientRect());
      return { x: Math.min(...ls.map((r) => r.left)) - 16, y: b.y, right: b.right, bottom: b.bottom };`,
  },
  // Dithering: a stroke in crosshatching and one in bricks, and the patterns' submenu open.
  {
    name: 'dither',
    device: DESKTOP,
    setup: `__ed.newFile(40, 24, 'Dithering');
      await wait(200);
      ui.uiStore.set((s) => ({ preview: { ...s.preview, open: false } }));
      __ed.setView('grid', false);
      __ed.setPalettePreset('endesga32');
      baipix.setTool('pencil');
      baipix.setColor('#3a4466', 'primary');
      baipix.setColor('#8b9bb4', 'secondary');
      baipix.setOptions({ size: 8, roundTip: false, dither: true, ditherPattern: 'hatching' });
      baipix.stroke([[6, 7], [33, 7]]);
      baipix.setColor('#3e2731', 'primary');
      baipix.setColor('#e4a672', 'secondary');
      baipix.setOptions({ ditherPattern: 'bricks' });
      baipix.stroke([[6, 17], [33, 17]]);
      const vp = (await import('/src/ui/viewport.ts')).viewport;
      vp.zoomTo(13);
      vp.centerOn(52, 12);
      // The side panels out of the picture: only the drawing, the options and the menus.
      const st = document.createElement('style');
      st.textContent = '.panel-right, .panel-left, .coordinates { visibility: hidden !important; }';
      document.head.append(st);
      await wait(300);`,
    act: async (page) => {
      await page.click('.options-more');
      await sleep(300);
      await page
        .getByRole('menuitem', { name: /Dithering/ })
        .first()
        .hover();
      await sleep(500);
      // The two menus moved beside the drawing, the submenu level with its item.
      await page.evaluate(async () => {
        const c = [...document.querySelectorAll('canvas')]
          .sort((a, b) => b.width - a.width)[0]
          .getBoundingClientRect();
        const vp = (await import('/src/ui/viewport.ts')).viewport;
        const d = window.__ed.getState().doc;
        const x = c.x + vp.originX / vp.dpr,
          y = c.y + vp.originY / vp.dpr,
          z = vp.scale / vp.dpr;
        const [menu, sub] = [...document.querySelectorAll('.menu')];
        const item = [...menu.querySelectorAll('[role=menuitem]')].find((e) =>
          /Dithering/.test(e.textContent),
        );
        const m = menu.getBoundingClientRect();
        const left = x + d.width * z + 28;
        const top = y + 8;
        const dy = item.getBoundingClientRect().top - m.top;
        for (const [el, l, t] of [
          [menu, left, top],
          [sub, left + m.width + 4, top + dy - 6],
        ])
          Object.assign(el.style, {
            position: 'fixed',
            left: l + 'px',
            top: t + 'px',
            right: 'auto',
            bottom: 'auto',
            transform: 'none',
          });
      });
      await sleep(200);
    },
    area: `const b = await (async () => { ${BOARD(16)} })();
      const ms = [...document.querySelectorAll('.menu')].map((e) => e.getBoundingClientRect());
      return { x: Math.min(b.x, ...ms.map((r) => r.left)) - 8, y: Math.min(b.y, ...ms.map((r) => r.top)) - 8, right: Math.max(b.right, ...ms.map((r) => r.right)) + 16, bottom: Math.max(b.bottom, ...ms.map((r) => r.bottom)) + 16 };`,
  },
  // A phone: the frog, and the one toolbar at the bottom.
  {
    name: 'phone',
    device: PHONE,
    frame: 'phone',
    setup: `${FROG}`,
  },
  // The same phone with the other tools open, each with its name.
  {
    name: 'phone-tools',
    device: PHONE,
    frame: 'phone',
    setup: `${FROG}`,
    act: async (page) => {
      await page.locator('.mobile-toolbar [aria-label="All tools"]').click();
      await sleep(500);
    },
  },
  // Grayscale: the frog in color, then the same with View › Grayscale on, side by side.
  {
    name: 'grayscale',
    device: DESKTOP,
    setup: `${FROG}`,
    area: BOARD(0),
    then: `ui.uiStore.set({ grayscale: true });`,
  },
  // Unique tiles: the frog with the 8×8 grid on, and the count in the line above the canvas.
  {
    name: 'tiles',
    device: DESKTOP,
    setup: `${FROG} __ed.setView('grid', true); await wait(300);
      // The line moved just above the board, so both fit in one picture.
      const b = await (async () => { ${BOARD(0)} })();
      const pill = document.querySelector('.coordinates');
      const w = pill.getBoundingClientRect().width;
      Object.assign(pill.style, { position: 'fixed', left: (b.x + b.right) / 2 - w / 2 + 'px', top: b.y - 64 + 'px', right: 'auto', transform: 'none' });
      await wait(200);`,
    area: `const b = await (async () => { ${BOARD(0)} })();
      const c = document.querySelector('.coordinates').getBoundingClientRect();
      return { x: Math.min(b.x, c.left) - 20, y: c.top - 16, right: Math.max(b.right, c.right) + 20, bottom: b.bottom + 20 };`,
  },
];

/**
 * A tablet around a screenshot: a dark bezel with rounded corners, the screen's corners rounded
 * too, and a small camera on the long top edge. The rest stays transparent. In device pixels.
 */
async function tablet(png, phone = false) {
  const { width: w, height: h } = await sharp(png).metadata();
  const bezel = Math.round(Math.min(w, h) * (phone ? 0.045 : 0.035));
  const W = w + bezel * 2;
  const H = h + bezel * 2;
  const outer = phone ? Math.round(w * 0.16) : Math.round(bezel * 1.9);
  const inner = phone ? Math.round(w * 0.13) : Math.round(bezel * 0.75);
  const landscape = w > h;
  const cam = landscape ? { x: W / 2, y: bezel / 2 } : { x: W / 2, y: bezel / 2 };
  const mask = Buffer.from(
    `<svg width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="${inner}" fill="#fff"/></svg>`,
  );
  const screen = await sharp(png)
    .composite([{ input: mask, blend: 'dest-in' }])
    .png()
    .toBuffer();
  const body = Buffer.from(`<svg width="${W}" height="${H}">
    <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="${outer}" fill="#1b1b1d" stroke="#4a4a4f" stroke-width="3"/>
    ${phone ? '' : `<circle cx="${cam.x}" cy="${cam.y}" r="${Math.max(3, bezel * 0.12)}" fill="#2c2c30"/>`}
  </svg>`);
  const png2 = await sharp({
    create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([
      { input: body, left: 0, top: 0 },
      { input: screen, left: bezel, top: bezel },
    ])
    .png()
    .toBuffer();
  return { png: png2, bezel };
}

/**
 * A plain stylus over the picture, its tip at `tip` (device pixels), the body going up to the
 * right and out past the tablet's edge: the picture grows on the top and the right to make room.
 */
async function withPen(png, tip) {
  const { width: w, height: h } = await sharp(png).metadata();
  const L = Math.round(h * 0.62);
  const D = Math.round(h * 0.032);
  const angle = -52;
  const rad = (angle * Math.PI) / 180;
  const end = { x: tip.x + Math.cos(rad) * L, y: tip.y + Math.sin(rad) * L };
  const padTop = Math.max(0, Math.ceil(-(end.y - D * 2)));
  const padRight = Math.max(0, Math.ceil(end.x + D * 2 - w));
  const W = w + padRight;
  const H = h + padTop;
  const tx = tip.x;
  const ty = tip.y + padTop;
  const cone = Math.round(D * 2.2);
  const svg = Buffer.from(`<svg width="${W}" height="${H}">
    <defs>
      <linearGradient id="b" x1="0" y1="${-D / 2}" x2="0" y2="${D / 2}" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#ffffff"/><stop offset="0.55" stop-color="#ececef"/><stop offset="1" stop-color="#c4c4ca"/>
      </linearGradient>
      <filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${D * 0.35}"/></filter>
    </defs>
    <g transform="translate(${tx + D * 0.5} ${ty + D * 0.6}) rotate(${angle})" opacity="0.28" filter="url(#s)">
      <path d="M0 0 L${cone} ${-D / 2} H${L - D / 2} a${D / 2} ${D / 2} 0 0 1 0 ${D} H${cone} Z" fill="#000"/>
    </g>
    <g transform="translate(${tx} ${ty}) rotate(${angle})">
      <path d="M0 0 L${cone} ${-D / 2} H${L - D / 2} a${D / 2} ${D / 2} 0 0 1 0 ${D} H${cone} Z" fill="url(#b)" stroke="#a9a9b0" stroke-width="${Math.max(1, D * 0.04)}"/>
      <path d="M0 0 L${cone * 0.32} ${-D * 0.15} V${D * 0.15} Z" fill="#3a3a3e"/>
      <rect x="${L * 0.62}" y="${-D / 2}" width="${D * 0.12}" height="${D}" fill="#d0d0d6"/>
    </g>
  </svg>`);
  return sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([
      { input: png, left: 0, top: padTop },
      { input: svg, left: 0, top: 0 },
    ])
    .png()
    .toBuffer();
}

/** A phone's status bar, 94 device pixels tall: the time on the left; signal, Wi-Fi and battery on the right. */
const statusBar = (W, ink) =>
  Buffer.from(`<svg width="${W}" height="94">
    <text x="${W * 0.2}" y="62" text-anchor="middle" font-family="-apple-system, 'SF Pro Text', 'Helvetica Neue', Helvetica, sans-serif" font-size="34" font-weight="600" fill="${ink}">9:41</text>
    <g fill="${ink}" transform="translate(${W - 196} 38)">
      <rect x="0" y="16" width="6" height="8" rx="1.5"/><rect x="10" y="11" width="6" height="13" rx="1.5"/>
      <rect x="20" y="6" width="6" height="18" rx="1.5"/><rect x="30" y="0" width="6" height="24" rx="1.5"/>
    </g>
    <g fill="none" stroke="${ink}" stroke-width="4.5" stroke-linecap="round" transform="translate(${W - 132} 38)">
      <path d="M2 9 A 22 22 0 0 1 34 9"/><path d="M8 15.5 A 13.5 13.5 0 0 1 28 15.5"/>
      <circle cx="18" cy="22" r="2.6" fill="${ink}" stroke="none"/>
    </g>
    <g transform="translate(${W - 84} 37)">
      <rect x="1" y="1" width="48" height="24" rx="7" fill="none" stroke="${ink}" stroke-width="2.5" opacity="0.45"/>
      <rect x="5" y="5" width="40" height="16" rx="4" fill="${ink}"/>
      <path d="M52 9 v8 a3 3 0 0 0 0 -8" fill="${ink}" opacity="0.45"/>
    </g>
  </svg>`);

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
    if (shot.act) await shot.act(page);
    await sleep(800);
    let clip;
    if (shot.area) {
      const b = await page.evaluate(`(async () => { ${shot.area} })()`);
      clip = {
        x: Math.max(0, b.x),
        y: Math.max(0, b.y),
        width: b.right - Math.max(0, b.x),
        height: b.bottom - Math.max(0, b.y),
      };
    }
    let png = await page.screenshot({ clip });
    if (shot.then) {
      // The same area again after `then`, put beside the first, with a gap between.
      await page.evaluate(`(async () => { ${shot.then} })()`);
      await sleep(500);
      const second = await page.screenshot({ clip });
      const { width, height } = await sharp(png).metadata();
      const gap = 32;
      const bg = theme === 'dark' ? '#141414' : '#f5f5f5';
      png = await sharp({ create: { width: width * 2 + gap, height, channels: 4, background: bg } })
        .composite([
          { input: png, left: 0, top: 0 },
          { input: second, left: width + gap, top: 0 },
        ])
        .png()
        .toBuffer();
    }
    if (shot.frame) {
      if (shot.frame === 'phone') {
        // Room for the status bar on top and the home bar below, in the page's own color.
        const { data } = await sharp(png)
          .extract({ left: 4, top: 4, width: 1, height: 1 })
          .raw()
          .toBuffer({ resolveWithObject: true });
        const bg = { r: data[0], g: data[1], b: data[2], alpha: 1 };
        const meta = await sharp(png).metadata();
        const homeBar = Buffer.from(
          `<svg width="${meta.width}" height="68"><rect x="${meta.width / 2 - 135}" y="34" width="270" height="10" rx="5" fill="${theme === 'dark' ? '#f2f2f2' : '#111'}" opacity="0.8"/></svg>`,
        );
        png = await sharp(png).extend({ top: 94, bottom: 68, background: bg }).png().toBuffer();
        png = await sharp(png)
          .composite([
            { input: statusBar(meta.width, theme === 'dark' ? '#f2f2f2' : '#111'), left: 0, top: 0 },
            { input: homeBar, left: 0, top: meta.height + 94 },
          ])
          .png()
          .toBuffer();
      }
      const framed = await tablet(png, shot.frame === 'phone');
      png = framed.png;
      if (shot.pen) {
        const t = await page.evaluate(`(async () => { ${shot.pen} })()`);
        png = await withPen(png, { x: t.x * 2 + framed.bezel, y: t.y * 2 + framed.bezel });
      }
    }
    const file = `${out}/${shot.name}-${theme}.webp`;
    await sharp(png).webp({ quality: 88 }).toFile(file);
    console.log(`Wrote ${file}`);
    await context.close();
  }
}
// The languages card, a plain page of its own.
if (!only || only.includes('languages')) {
  for (const theme of ['light', 'dark']) {
    const page = await browser.newPage({ viewport: { width: 1100, height: 688 }, deviceScaleFactor: 2 });
    await page.goto(`file://${root}scripts/blog-cards/languages-0-9.html${theme === 'dark' ? '?dark' : ''}`);
    await sleep(1500);
    const file = `${out}/languages-${theme}.webp`;
    await sharp(await page.screenshot())
      .webp({ quality: 90 })
      .toFile(file);
    console.log(`Wrote ${file}`);
    await page.close();
  }
}
await browser.close();
stop();
