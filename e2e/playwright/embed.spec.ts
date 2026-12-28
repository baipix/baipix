import { expect, test } from '@playwright/test';
import { clickMenuItem, createNewFile, drawAtCanvasCenter } from './helpers';

test('copies embed link and code and opens read-only viewer without editor chrome', async ({
  page,
  context,
  browser,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await createNewFile(page);
  await drawAtCanvasCenter(page);

  await clickMenuItem(page, 'File', 'Copy embed link');
  await expect(page.getByText('Embed link copied to clipboard.')).toBeVisible();

  const embedUrl = await page.evaluate(() => navigator.clipboard.readText());
  expect(embedUrl).toContain('embed=1');
  expect(embedUrl).toContain('#share=');

  await clickMenuItem(page, 'File', 'Copy embed code');
  await expect(page.getByText('Embed code copied to clipboard.')).toBeVisible();

  const embedCode = await page.evaluate(() => navigator.clipboard.readText());
  expect(embedCode).toContain('<iframe ');
  expect(embedCode).toContain('embed=1');
  expect(embedCode).toContain('#share=');

  const embedContext = await browser.newContext({
    baseURL: new URL(page.url()).origin,
    locale: 'en-US',
  });

  try {
    const embedPage = await embedContext.newPage();
    await embedPage.goto(embedUrl);

    await expect(embedPage.locator('canvas.embed-canvas')).toBeVisible();
    await expect(embedPage.locator('.menubar')).toHaveCount(0);
    await expect(embedPage.locator('aside.panel-left')).toHaveCount(0);

    // Hash stays intact so reloads keep showing the drawing.
    expect(embedPage.url()).toContain('embed=1');
    expect(embedPage.url()).toContain('#share=');

    const openLink = embedPage.getByRole('link', { name: 'Open in Baipix' });
    await expect(openLink).toBeVisible();
    const openHref = await openLink.getAttribute('href');
    expect(openHref).toContain('#share=');
    expect(openHref).not.toContain('embed=1');

    await embedPage.reload();
    await expect(embedPage.locator('canvas.embed-canvas')).toBeVisible();
    expect(embedPage.url()).toContain('#share=');
  } finally {
    await embedContext.close();
  }
});

test('shows a clear error when the embed hash is invalid or missing', async ({ page }) => {
  await page.goto('/?embed=1');
  await expect(page.getByRole('alert')).toContainText('No drawing found in this link.');
  await expect(page.getByRole('link', { name: 'Open in Baipix' })).toBeVisible();

  await page.goto('/?embed=1#share=not-valid-data');
  await expect(page.getByRole('alert')).toContainText('This embed link is invalid or corrupted.');
  await expect(page.getByRole('link', { name: 'Open in Baipix' })).toBeVisible();
});

test('supports animation playback controls and board switching in embed mode', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await createNewFile(page);
  await drawAtCanvasCenter(page);

  // Open the timeline and add a second frame so the drawing is animated.
  await page.locator('.animate-button').click();
  await page.getByRole('button', { name: 'New frame', exact: true }).click();
  await expect(page.locator('.timeline-frame')).toHaveCount(2);

  // Add a second board to the same file.
  await clickMenuItem(page, 'File', 'New board');

  await clickMenuItem(page, 'File', 'Copy embed link');
  await expect(page.getByText('Embed link copied to clipboard.')).toBeVisible();
  const embedUrl = await page.evaluate(() => navigator.clipboard.readText());

  await page.goto(embedUrl);
  await expect(page.locator('canvas.embed-canvas')).toBeVisible();

  // Board switcher appears for multi-board files.
  const boardCounter = page.locator('.embed-board-count');
  await expect(boardCounter).toHaveText('1 / 2');

  await page.getByRole('button', { name: 'Next board' }).click();
  await expect(boardCounter).toHaveText('2 / 2');

  // Switch back to the animated board and toggle playback.
  await page.getByRole('button', { name: 'Previous board' }).click();
  await expect(boardCounter).toHaveText('1 / 2');

  const pauseOrPlay = page.getByRole('button', { name: /Pause animation|Play animation/ });
  await expect(pauseOrPlay).toBeVisible();
  const before = await pauseOrPlay.getAttribute('aria-pressed');
  await pauseOrPlay.click();
  await expect(pauseOrPlay).toHaveAttribute('aria-pressed', before === 'true' ? 'false' : 'true');
});
