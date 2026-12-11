import { expect, test } from '@playwright/test';
import { createNewFile } from './helpers';

test('opens the editor home screen', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/Baipix editor/i);

  const createButton = page
    .locator('.home-welcome-actions')
    .getByRole('button', { name: 'Create', exact: true });

  await expect(createButton).toBeVisible();
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, locale: 'en-US' });

  test('tools, icon buttons, rows and menu rows are big enough for a finger', async ({ page }) => {
    await createNewFile(page);

    const height = async (selector: string) => (await page.locator(selector).first().boundingBox())!.height;
    expect(await height('.toolbar .tool-btn')).toBe(44);
    expect(await height('.panel-left .icon-btn')).toBe(44);
    expect(await height('.panel-left .item')).toBe(44);
    expect(await height('.panel-right .field')).toBe(36);

    await page.getByRole('button', { name: 'Main menu' }).click();

    await page.getByRole('menu').getByRole('menuitem', { name: 'Layer', exact: true }).click();
    expect(await height('.menu .menu-item')).toBe(44);
    // A tablet: the tools stand in a rail down the left edge, the options at the bottom, clear of it.
    const toolbar = (await page.locator('.toolbar').boundingBox())!;
    const options = (await page.locator('.tool-options').boundingBox())!;
    expect(toolbar.x).toBeLessThan(20);
    expect(toolbar.height).toBeGreaterThan(toolbar.width);
    expect(options.x).toBeGreaterThanOrEqual(toolbar.x + toolbar.width);
  });
});

test.describe('on a tablet held upright', () => {
  test.use({ hasTouch: true, locale: 'en-US', viewport: { width: 768, height: 1024 } });

  test('the panels are closed, and open over the drawing from the top bar', async ({ page }) => {
    await createNewFile(page);

    await expect(page.locator('.mobile-toolbar')).toBeHidden();
    await expect(page.locator('.toolbar')).toBeVisible();
    await expect(page.locator('.panel-left')).toBeHidden();
    await expect(page.locator('.panel-right')).toBeHidden();

    await page
      .locator('.tablet-bar-workspace-controls')
      .getByRole('button', { name: 'Files and layers' })
      .click();
    await expect(page.locator('.panel-left')).toBeVisible();
    // A tap beside closes it.
    await page.locator('.canvas-wrap').click({ position: { x: 400, y: 300 } });
    await expect(page.locator('.panel-left')).toBeHidden();
  });

  test('the palette is a strip at the bottom: a tap picks a color', async ({ page }) => {
    await createNewFile(page);

    const strip = page.getByRole('toolbar', { name: 'Colors' });
    await expect(strip).toBeVisible();
    const swatch = strip.locator('.color-strip-swatch').nth(3);
    await swatch.tap();
    await expect(swatch).toHaveClass(/is-primary/);
    // The tool options stay above it.
    const options = await page.locator('.tool-options').boundingBox();
    const bar = await strip.boundingBox();
    expect(options!.y + options!.height).toBeLessThanOrEqual(bar!.y);
  });
});

test.describe('on a phone', () => {
  test.use({ hasTouch: true, locale: 'en-US', viewport: { width: 375, height: 812 } });

  test('the toolbar fits, and its sheets give every tool and the colors', async ({ page }) => {
    await createNewFile(page);

    const toolbar = page.locator('.mobile-toolbar');
    await expect(toolbar).toBeVisible();
    await expect(page.locator('.toolbar')).toBeHidden();
    // Nothing to scroll: the whole bar is on screen.
    const box = (await toolbar.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(375);
    expect(await toolbar.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);

    // A tool from the sheet takes the last place on the bar.
    await toolbar.getByRole('button', { name: 'All tools' }).tap();
    const sheet = page.getByRole('dialog', { name: 'Tools' });
    await sheet.getByRole('button', { name: 'Spray' }).tap();
    await expect(sheet).toBeHidden();
    await expect(toolbar.getByRole('button', { name: 'Spray' })).toHaveAttribute('aria-pressed', 'true');
    await toolbar.getByRole('button', { name: 'Eraser' }).tap();
    await expect(toolbar.getByRole('button', { name: 'Spray' })).toHaveAttribute('aria-pressed', 'false');

    // A color from the sheet becomes the one drawn with, and the sheet closes.
    await toolbar.getByRole('button', { name: 'Colors' }).tap();
    const colors = page.getByRole('dialog', { name: 'Colors' });
    const swatch = colors.locator('.mobile-swatch').nth(3);
    const color = await swatch.evaluate((el) => getComputedStyle(el).backgroundColor);
    await swatch.tap();
    await expect(colors).toBeHidden();
    await expect(toolbar.locator('.mobile-chip.is-primary')).toHaveCSS('background-color', color);
  });

  test("a submenu takes its menu's place, with a way back", async ({ page }) => {
    await createNewFile(page);

    await page.locator('.mobile-bar').getByRole('button', { name: 'Main menu' }).tap();
    const menu = page.locator('.menu');
    await expect(menu.getByRole('menuitem', { name: 'Edit', exact: true })).toBeVisible();

    const top = (await menu.boundingBox())!.y;
    await menu.getByRole('menuitem', { name: 'File', exact: true }).tap();
    // One menu, showing File's items under its name.
    await expect(menu).toHaveCount(1);
    // It stays where it was, however tall the submenu: it doesn't jump over the top bar.
    await expect.poll(async () => (await menu.boundingBox())!.y).toBe(top);
    const box = (await menu.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(812);
    await expect(menu.getByRole('menuitem', { name: 'New file…' })).toBeVisible();
    await expect(menu.getByRole('menuitem', { name: 'Edit', exact: true })).toBeHidden();

    await menu.getByRole('button', { name: 'File', exact: true }).tap();
    await expect(menu.getByRole('menuitem', { name: 'Edit', exact: true })).toBeVisible();
  });
});

test.describe('on a phone, the properties', () => {
  test.use({ hasTouch: true, locale: 'en-US', viewport: { width: 375, height: 812 } });

  test('have swatches and rows a finger can pick', async ({ page }) => {
    await createNewFile(page);
    await page.locator('.mobile-bar').getByRole('button', { name: 'Properties' }).tap();

    const sheet = page.locator('.panel-right');
    const swatch = (await sheet.locator('.palette-grid .swatch').first().boundingBox())!;
    expect(swatch.width).toBeGreaterThanOrEqual(40);
    expect(swatch.height).toBeGreaterThanOrEqual(40);
    const title = (await sheet.locator('.section-title').first().boundingBox())!;
    expect(title.height).toBeGreaterThanOrEqual(44);
    // A swipe that starts on a swatch scrolls the sheet.
    await expect(sheet.locator('.palette-grid .swatch').first()).toHaveCSS('touch-action', 'pan-y');
  });
});

// Rename the current file through the main File menu on mobile.
test.describe('on a phone, the file', () => {
  test.use({ hasTouch: true, locale: 'en-US', viewport: { width: 375, height: 812 } });

  test('is renamed from the File menu', async ({ page }) => {
    await createNewFile(page);

    const bar = page.locator('.mobile-bar');

    // Open the main menu using the logo.
    await bar.getByRole('button', { name: 'Main menu' }).tap();

    // Open the File submenu and select Rename.
    const menu = page.locator('.menu');
    await menu.getByRole('menuitem', { name: 'File', exact: true }).tap();
    await menu.getByRole('menuitem', { name: 'Rename file F2', exact: true }).tap();
    const field = bar.getByRole('textbox', { name: 'File name' });
    await expect(field).toBeFocused();
    await field.fill('Robot');
    await field.press('Enter');

    await expect(bar.locator('.mobile-name')).toContainText('Robot');
  });
});

test('the right panel has no sheet header on a computer', async ({ page }) => {
  await createNewFile(page);
  await expect(page.locator('.panel-right')).toBeVisible();
  await expect(page.locator('.panel-right .sheet-header')).toBeHidden();
  await expect(page.locator('.sheet-close').first()).toBeHidden();
});

test.describe('on a phone, the timeline', () => {
  test.use({ hasTouch: true, locale: 'en-US', viewport: { width: 375, height: 812 } });

  test('sits under the tools, not over them', async ({ page }) => {
    await createNewFile(page);
    await page.keyboard.press('Shift+A');
    const timeline = page.locator('.timeline');
    await expect(timeline).toBeVisible();
    await expect
      .poll(async () => {
        const top = (await timeline.boundingBox())!.y;
        const bar = (await page.locator('.mobile-toolbar').boundingBox())!;
        return bar.y + bar.height <= top;
      })
      .toBe(true);
  });

  test('opens from the top bar as a strip of thumbnails, a long press opening a frame menu', async ({
    page,
  }) => {
    await createNewFile(page);
    await page.locator('.mobile-bar').getByRole('button', { name: 'Timeline' }).tap();
    const timeline = page.locator('.timeline.is-touch');
    await expect(timeline).toBeVisible();
    await expect(timeline.locator('.timeline-thumb')).toHaveCount(1);

    await timeline.getByRole('button', { name: 'New frame' }).tap();
    await expect(timeline.locator('.timeline-thumb')).toHaveCount(2);
    await expect(timeline.locator('.timeline-thumb').nth(1)).toHaveClass(/is-active/);

    const first = timeline.locator('.timeline-thumb').first();
    const box = (await first.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await expect(page.getByRole('menuitem', { name: /^Duration/ })).toBeVisible();
    await page.mouse.up();
    await page.getByRole('menuitem', { name: /^Duration/ }).tap();
    await page.getByRole('menuitem', { name: '200 ms' }).tap();
    await expect(first).toHaveAttribute('aria-label', 'Frame 1, 200 ms');
  });
});
