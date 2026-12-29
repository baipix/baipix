// The 0.9 post's screenshots on the cover's background: node scripts/blog-cards/cards-0-9.mjs
// Each picture goes in the middle of a 1100 px wide card with the soft violet gradient and a few
// pixels here and there (a night violet one for dark), and is written as <name>-card-<theme>.webp.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const require = createRequire(`${root}package.json`);
const { chromium } = require('playwright');
const sharp = createRequire(`${root}site/package.json`)('sharp');
const dir = `${root}site/public/blog/0-9`;

// name, CSS size of the picture, and whether it's a device (transparent around, no card corners).
const PICTURES = [
  ['tablet', 1237, 877, true],
  ['tablet-upright', 877, 1237, true],
  // The pen's tip on the end of the top stroke, where it presses hardest (in the picture's CSS pixels).
  ['pressure', 568, 232, false, 'pressure', { x: 531, y: 84 }],
  ['stamp', 816, 528],
  ['grayscale', 1552, 432],
  // The two halves of Grayscale, for the before and after slider: same card, same pixels.
  ['grayscale-color', 768, 432, false, 'grayscale-pair'],
  ['grayscale-gray', 768, 432, false, 'grayscale-pair'],
];
const WIDTH = 1100;
const PAD = 80;
const MAX_H = 760;

const BG = {
  light: [
    'linear-gradient(135deg, #e6defd 0%, #dfe2fc 50%, #d8e8fb 100%)',
    ['#c9bdfa', '#b9c6f7', '#ffffff', '#a996f2', '#cfe0fb'],
  ],
  dark: [
    'linear-gradient(135deg, #221d3a 0%, #1c1d33 50%, #172232 100%)',
    ['#4a3d8f', '#33407a', '#6e56cf', '#2c3d5c', '#5a4bb0'],
  ],
};

/** A few pixels along the edges, always the same for a given picture, kept off the middle. */
function pixels(seed, w, h, colors) {
  let s = seed;
  const rand = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  const out = [];
  for (let i = 0; i < 22; i++) {
    const side = i % 4;
    const x = side === 0 ? rand() * 70 : side === 1 ? w - 20 - rand() * 70 : rand() * w;
    const y = side === 2 ? rand() * 50 : side === 3 ? h - 20 - rand() * 50 : rand() * h;
    const c = colors[i % colors.length];
    const sx = Math.round(x / 12) * 12,
      sy = Math.round(y / 12) * 12;
    out.push(`<i style="left:${sx}px;top:${sy}px;background:${c}"></i>`);
    if (rand() > 0.6)
      out.push(
        `<i style="left:${sx + 12}px;top:${sy + 12}px;background:${colors[(i + 2) % colors.length]}"></i>`,
      );
  }
  return out.join('');
}

/** The same plain stylus as on the tablet shots, its tip at (x, y), going up to the right. */
function stylus(x, y) {
  const L = 260,
    D = 15,
    cone = 33,
    angle = -52;
  const body = `M0 0 L${cone} ${-D / 2} H${L - D / 2} a${D / 2} ${D / 2} 0 0 1 0 ${D} H${cone} Z`;
  return `<svg width="${WIDTH}" height="2000" style="position:absolute;left:0;top:0;overflow:visible">
    <defs>
      <linearGradient id="b" x1="0" y1="${-D / 2}" x2="0" y2="${D / 2}" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#ffffff"/><stop offset="0.55" stop-color="#ececef"/><stop offset="1" stop-color="#c4c4ca"/>
      </linearGradient>
      <filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>
    </defs>
    <g transform="translate(${x + 8} ${y + 9}) rotate(${angle})" opacity="0.25" filter="url(#s)"><path d="${body}" fill="#000"/></g>
    <g transform="translate(${x} ${y}) rotate(${angle})">
      <path d="${body}" fill="url(#b)" stroke="#a9a9b0" stroke-width="1"/>
      <path d="M0 0 L${cone * 0.32} ${-D * 0.15} V${D * 0.15} Z" fill="#3a3a3e"/>
      <rect x="${L * 0.62}" y="${-D / 2}" width="${D * 0.12}" height="${D}" fill="#d0d0d6"/>
    </g>
  </svg>`;
}

const browser = await chromium.launch();
for (const [name, w0, h0, device, seedName = name, tip] of PICTURES) {
  const scale = Math.min(1, (WIDTH - PAD * 2) / w0, MAX_H / h0);
  const w = Math.round(w0 * scale),
    h = Math.round(h0 * scale);
  const height = h + PAD * 2;
  for (const theme of ['light', 'dark']) {
    const [bg, colors] = BG[theme];
    const src = `data:image/webp;base64,${readFileSync(`${dir}/${name}-${theme}.webp`).toString('base64')}`;
    const shadow = device
      ? ''
      : `border-radius:12px;box-shadow:0 12px 40px rgba(40,30,90,${theme === 'dark' ? 0.5 : 0.16});`;
    const html = `<!doctype html><html><body style="margin:0;width:${WIDTH}px;height:${height}px;overflow:hidden;position:relative;background:${bg}">
      <style>i{position:absolute;width:12px;height:12px}</style>
      ${pixels(seedName.length * 997 + w0, WIDTH, height, colors)}
      <img src="${src}" style="position:absolute;left:${(WIDTH - w) / 2}px;top:${PAD}px;width:${w}px;height:${h}px;${shadow}" />
      ${tip ? stylus((WIDTH - w) / 2 + tip.x * scale, PAD + tip.y * scale) : ''}
      </body></html>`;
    const page = await browser.newPage({ viewport: { width: WIDTH, height }, deviceScaleFactor: 2 });
    await page.setContent(html);
    await page.waitForTimeout(300);
    const file = `${dir}/${name}-card-${theme}.webp`;
    await sharp(await page.screenshot())
      .webp({ quality: 88 })
      .toFile(file);
    console.log(`Wrote ${file} (${WIDTH}×${height})`);
    await page.close();
  }
}
await browser.close();
