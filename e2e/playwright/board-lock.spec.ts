import { expect, test } from '@playwright/test';
import { createNewFile, drawAtCanvasCenter } from './helpers';

test('board locks block keyboard history and explain blocked drawing', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('baipix.tourDone', '1'));
  await createNewFile(page, 16, 16);
  const before = await page.evaluate(() => {
    const api = window.baipix!;
    api.stroke([[0, 0]], { tool: 'pencil', color: '#ff0000' });
    api.stroke([[1, 0]], { tool: 'pencil', color: '#ff0000' });
    return api.pixels(0);
  });
  const row = page.locator('.panel-left .board-item');
  await row.hover();
  await row.getByRole('button', { name: 'Lock', exact: true }).click();
  await drawAtCanvasCenter(page);
  await expect(page.getByText('This board is locked. Unlock it to edit it.', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => window.baipix!.pixels(0))).toEqual(before);

  await page.keyboard.press('ControlOrMeta+z');
  await page.keyboard.press('ControlOrMeta+z');
  expect(await page.evaluate(() => window.baipix!.pixels(0))).toEqual(before);
  await expect(row).toHaveClass(/is-locked/);

  await row.getByRole('button', { name: 'Unlock', exact: true }).click();
  await page.keyboard.press('ControlOrMeta+z');
  const undone = await page.evaluate(() => window.baipix!.pixels(0));
  expect(undone[0].slice(0, 2)).toEqual(['#ff0000', null]);
  await row.hover();
  await row.getByRole('button', { name: 'Lock', exact: true }).click();
  await page.keyboard.press('ControlOrMeta+Shift+z');
  await page.keyboard.press('ControlOrMeta+Shift+z');
  expect(await page.evaluate(() => window.baipix!.pixels(0))).toEqual(undone);
  await row.getByRole('button', { name: 'Unlock', exact: true }).click();
  await page.keyboard.press('ControlOrMeta+Shift+z');
  expect(await page.evaluate(() => window.baipix!.pixels(0))).toEqual(before);
});
