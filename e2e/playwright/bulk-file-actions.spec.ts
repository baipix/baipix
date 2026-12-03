import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { createNewFile, drawAtCanvasCenter, waitUntilSaved } from './helpers';

// These tests use the English labels shown by the home screen.
test.use({ locale: 'en-US' });

/** The visible file cards in Grid view or rows in List view. */
const homeItems = (page: Page) => page.locator('.home-files .home-card, .home-files .home-table tbody tr');

/** The checkboxes used to select files in the current home-screen section. */
const fileCheckboxes = (page: Page) => page.locator('.home-files input[type="checkbox"]');

const homeNavigation = (page: Page) => page.locator('.home-nav');

async function openDrawings(page: Page) {
  await homeNavigation(page).getByRole('button', { name: 'Drawings', exact: true }).click();
}

async function openTrash(page: Page) {
  // The accessible name includes the item count when Trash is not empty.
  await homeNavigation(page)
    .getByRole('button', { name: /^Trash/ })
    .click();
}

async function selectFirstFiles(page: Page, count: number) {
  const checkboxes = fileCheckboxes(page);
  await expect(checkboxes).toHaveCount(await homeItems(page).count());

  for (let index = 0; index < count; index++) {
    // Selection checkboxes are hidden until their file card or row is hovered.
    await homeItems(page).nth(index).hover();
    await checkboxes.nth(index).check();
  }

  await expect(page.locator('.home-selection-toolbar')).toContainText(`${count} selected`);
}

/** Creates another drawing from the Create action on the files screen. */
async function createDrawingFromHome(page: Page) {
  await page.locator('.home-top-actions').getByRole('button', { name: 'Create', exact: true }).click();

  const dialog = page.locator('dialog.new-file-dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Board width').fill('32');
  await dialog.getByLabel('Board height').fill('32');
  await dialog.getByRole('button', { name: 'Create', exact: true }).click();

  await expect(dialog).toBeHidden();
  await expect(page.locator('canvas.canvas')).toBeVisible();
  await drawAtCanvasCenter(page);

  await page.getByRole('button', { name: 'All files', exact: true }).click();
  await expect(page.locator('.home')).toBeVisible();
}

/**
 * Checks the persisted workspace through a fresh, read-only page.
 * This also waits for the autosave debounce without using a fixed delay.
 */
async function expectSavedFileCounts(
  context: BrowserContext,
  expectedDrawings: number,
  expectedTrash: number,
) {
  await waitUntilSaved(context, async (probe) => {
    await expect(probe.locator('.home')).toBeVisible();
    await expect(homeItems(probe)).toHaveCount(expectedDrawings);

    await openTrash(probe);
    await expect(homeItems(probe)).toHaveCount(expectedTrash);
  });
}

test('deletes, undoes, restores and permanently deletes selected files', async ({ page, context }) => {
  // Create six non-empty drawings so they appear in the Drawings list.
  await createNewFile(page);
  await drawAtCanvasCenter(page);
  await page.getByRole('button', { name: 'All files', exact: true }).click();

  for (let index = 1; index < 6; index++) {
    await createDrawingFromHome(page);
  }

  await expect(homeItems(page)).toHaveCount(6);

  // Make sure all four files are in IndexedDB before deleting any of them.
  // The storage adapter can move a removed file to Trash only if it was saved before deletion.
  await expectSavedFileCounts(context, 6, 0);

  // Delete two selected drawings.
  await selectFirstFiles(page, 2);
  await page.locator('.home-selection-toolbar').getByRole('button', { name: 'Delete', exact: true }).click();

  await expect(homeItems(page)).toHaveCount(4);
  await expect(page.locator('.toast')).toContainText('deleted');

  // Wait until the deleted files are actually persisted in Trash before using Undo.
  await expectSavedFileCounts(context, 4, 2);

  // One Undo action restores the entire deleted batch.
  await page.locator('.toast').getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(homeItems(page)).toHaveCount(6);
  await expectSavedFileCounts(context, 6, 0);

  // Move four drawings to Trash, leaving two in Drawings.
  await selectFirstFiles(page, 4);

  await page.locator('.home-selection-toolbar').getByRole('button', { name: 'Delete', exact: true }).click();

  await expect(homeItems(page)).toHaveCount(2);
  await expectSavedFileCounts(context, 2, 4);

  await openTrash(page);
  await expect(homeItems(page)).toHaveCount(4);

  // Restore two selected files and verify that they return to Drawings.
  await selectFirstFiles(page, 2);
  await page.locator('.home-selection-toolbar').getByRole('button', { name: 'Restore', exact: true }).click();

  await expect(homeItems(page)).toHaveCount(2);
  await expectSavedFileCounts(context, 4, 2);

  await openDrawings(page);
  await expect(homeItems(page)).toHaveCount(4);
  await openTrash(page);
  await expect(homeItems(page)).toHaveCount(2);

  // Permanent deletion must show a confirmation before removing the selected files.
  await selectFirstFiles(page, 2);
  await page
    .locator('.home-selection-toolbar')
    .getByRole('button', { name: /Delete for good/ })
    .click();

  const confirmation = page.locator('dialog.dialog[open]');
  await expect(confirmation).toBeVisible();
  await expect(confirmation).toContainText('Permanently delete 2 files? This cannot be undone.');
  await expect(homeItems(page)).toHaveCount(2);

  await confirmation.getByRole('button', { name: 'Delete for good', exact: true }).click();

  await expect(homeItems(page)).toHaveCount(0);
  await expect(page.getByText('Nothing in the trash.', { exact: true })).toBeVisible();
});
