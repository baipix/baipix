import { expect, test, type Page } from '@playwright/test';
import {
  activeLayerThumbnailHasPixels,
  createNewFile,
  drawAtCanvasCenter,
  waitUntilSaved,
  openEditor,
} from './helpers';

// Total time to wait for the autosave to land
const SAVE_TIMEOUT = 10_000;
// Keeps each probe short enough for several retries within SAVE_TIMEOUT.
const PROBE_TIMEOUT = 2_000;

const toolButton = (page: Page, name: 'Undo' | 'Redo') =>
  page.getByRole('toolbar', { name: 'Tools' }).getByRole('button', { name, exact: true });

test('keeps a drawing after reloading the page', async ({ page, context }) => {
  await createNewFile(page);
  await drawAtCanvasCenter(page);

  // Keep the original page open so pagehide cannot flush the pending save:
  // only the autosave can put the drawing into storage.
  await waitUntilSaved(
    context,
    async (restored) => {
      await expect(restored.locator('canvas.canvas')).toBeVisible({ timeout: PROBE_TIMEOUT });
      await expect.poll(() => activeLayerThumbnailHasPixels(restored), { timeout: PROBE_TIMEOUT }).toBe(true);
    },
    SAVE_TIMEOUT,
  );
});

test('restores Undo and Redo history after reloading the page', async ({ page, context }) => {
  await createNewFile(page);
  await drawAtCanvasCenter(page);

  // The drawing (0.6 s) and its history (2 s) are saved separately: wait for the history.
  await waitUntilSaved(
    context,
    async (restored) => {
      await expect(toolButton(restored, 'Undo')).toBeEnabled({ timeout: PROBE_TIMEOUT });
    },
    SAVE_TIMEOUT,
  );

  const restoredPage = await openEditor(context);

  await expect.poll(() => activeLayerThumbnailHasPixels(restoredPage)).toBe(true);
  await expect(toolButton(restoredPage, 'Undo')).toBeEnabled();

  await toolButton(restoredPage, 'Undo').click();
  await expect.poll(() => activeLayerThumbnailHasPixels(restoredPage)).toBe(false);

  // The Undo moved a step to Redo: wait until that history is saved too.
  await waitUntilSaved(
    context,
    async (restored) => {
      await expect(toolButton(restored, 'Redo')).toBeEnabled({ timeout: PROBE_TIMEOUT });
    },
    SAVE_TIMEOUT,
  );

  const redoPage = await openEditor(context);

  await expect(toolButton(redoPage, 'Redo')).toBeEnabled();

  await toolButton(redoPage, 'Redo').click();
  await expect.poll(() => activeLayerThumbnailHasPixels(redoPage)).toBe(true);
});

test('shows a reload message when the database is newer than the app', async ({ page }) => {
  // Open a same-origin static file without starting the app.
  await page.goto('/pwa-192.png');

  // Create a database with a newer version.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('baipix', 4);

        request.onsuccess = () => {
          request.result.close();
          resolve();
        };

        request.onerror = () => reject(request.error);
      }),
  );

  // Start the older app version.
  await page.goto('/');

  const alert = page.getByRole('alert');
  await expect(alert).toContainText('A newer Baipix is open. Reload the page.');
  await expect(alert.getByRole('button', { name: 'Reload', exact: true })).toBeVisible();

  // The app must not start an empty workspace.
  await expect(page.locator('.home')).toHaveCount(0);

  // Wait longer than the autosave debounce.
  await page.waitForTimeout(700);

  await expect(
    page.getByText('Unable to save in this browser: remember to download your files.'),
  ).toHaveCount(0);
});
