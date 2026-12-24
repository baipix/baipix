import { expect, test, type Page } from '@playwright/test';

import { pack } from '../../src/engine/color';
import { createDocument } from '../../src/engine/document';
import { animatedSvgOf } from '../../src/engine/export/animatedSvg';
import { addFrame } from '../../src/engine/frames';
import { observeImageColors } from './helpers';

test.use({ reducedMotion: 'reduce' });

const RED = pack(255, 0, 0);
const BLUE = pack(0, 0, 255);

function createAnimatedSvg(): string {
  const doc = createDocument('Animated SVG test', 1, 1, 'Art');

  doc.render.pixelSize = 1;
  doc.layers[0].pixels[0] = RED;

  addFrame(doc, 0);
  doc.layers[0].pixels[0] = BLUE;

  doc.frames![0].duration = 120;
  doc.frames![1].duration = 120;

  return animatedSvgOf(doc);
}

async function mountAnimatedSvg(page: Page): Promise<void> {
  await page.goto('/');

  const svg = createAnimatedSvg();

  await page.evaluate(async (source) => {
    const image = new Image();

    image.id = 'animated-svg-probe';
    image.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;';
    image.src = URL.createObjectURL(new Blob([source], { type: 'image/svg+xml' }));

    document.body.append(image);

    await image.decode();
  }, svg);
}

async function openAnimatedSvgDocument(page: Page): Promise<void> {
  const svg = createAnimatedSvg();

  await page.route('**/animated-svg-probe.svg', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'image/svg+xml',
      body: svg,
    }),
  );

  await page.goto('/animated-svg-probe.svg');
}

test('plays an animated SVG inside an img', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await mountAnimatedSvg(page);

  const colors = await observeImageColors(page.locator('#animated-svg-probe'), 600);

  expect(colors).toContain('255,0,0,255');
  expect(colors).toContain('0,0,255,255');
});

test('respects reduced motion inside an img', async ({ page, browserName }) => {
  test.fail(
    browserName === 'chromium',
    'Chromium does not apply the reduced-motion preference to SVGs embedded through img.',
  );

  await mountAnimatedSvg(page);

  const colors = await observeImageColors(page.locator('#animated-svg-probe'), 600);

  expect(colors).toContain('255,0,0,255');
  expect(colors).not.toContain('0,0,255,255');
});

test('respects reduced motion when opened as a standalone SVG document', async ({ page }) => {
  await openAnimatedSvgDocument(page);

  const result = await page.evaluate(() => {
    const frames = [...document.querySelectorAll<SVGGElement>('.f')];

    return {
      isSvgDocument: document.documentElement.localName === 'svg',
      reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      animations: document.getAnimations().length,
      opacities: frames.map((frame) => getComputedStyle(frame).opacity),
    };
  });

  expect(result).toEqual({
    isSvgDocument: true,
    reducedMotion: true,
    animations: 0,
    opacities: ['1', '0'],
  });
});
