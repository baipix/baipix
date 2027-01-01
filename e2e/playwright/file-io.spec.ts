import { Buffer } from 'node:buffer';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import {
  activeLayerThumbnailHasPixels,
  clickMenuItem,
  createNewFile,
  createPngBuffer,
  getLayerNames,
  drawAtCanvasCenter,
} from './helpers';

function readStoredZipEntries(archive: Buffer): Map<string, Buffer> {
  const entries = new Map<string, Buffer>();
  let offset = 0;

  while (offset + 30 <= archive.length && archive.readUInt32LE(offset) === 0x04034b50) {
    const method = archive.readUInt16LE(offset + 8);

    if (method !== 0) {
      throw new Error(`Unexpected ZIP compression method: ${method}`);
    }

    const size = archive.readUInt32LE(offset + 18);
    const nameLength = archive.readUInt16LE(offset + 26);
    const extraLength = archive.readUInt16LE(offset + 28);

    const nameStart = offset + 30;
    const dataStart = nameStart + nameLength + extraLength;
    const name = archive.toString('utf8', nameStart, nameStart + nameLength);

    entries.set(name, archive.subarray(dataStart, dataStart + size));
    offset = dataStart + size;
  }

  return entries;
}

test('opens a saved .baipix file with the same layers', async ({ page, browser }) => {
  await createNewFile(page);

  const layerPanel = page.locator('aside.panel-left');
  await layerPanel.getByRole('button', { name: 'New layer' }).click();

  await expect.poll(() => getLayerNames(page)).toEqual(['Layer 2', 'Layer 1']);
  const originalLayers = await getLayerNames(page);

  // Download the document in Baipix format.
  const downloadPromise = page.waitForEvent('download');
  await clickMenuItem(page, 'File', 'Download as .baipix');

  const download = await downloadPromise;
  const filename = download.suggestedFilename();

  expect(filename).toMatch(/\.baipix$/);

  const buffer = await readFile(await download.path());

  // Use a clean browser context so the file is opened as a new workspace.
  const reopenedContext = await browser.newContext({
    baseURL: new URL(page.url()).origin,
    locale: 'en-US',
  });

  try {
    const reopenedPage = await reopenedContext.newPage();
    await createNewFile(reopenedPage);

    const fileChooserPromise = reopenedPage.waitForEvent('filechooser');
    await clickMenuItem(reopenedPage, 'File', 'Open a .baipix file…');

    const fileChooser = await fileChooserPromise;

    await fileChooser.setFiles({
      name: filename,
      mimeType: 'application/json',
      buffer,
    });
    await expect(reopenedPage.locator('canvas.canvas')).toBeVisible();
    await expect.poll(() => getLayerNames(reopenedPage)).toEqual(originalLayers);
  } finally {
    await reopenedContext.close();
  }
});

test('imports a PNG image from the home screen', async ({ page }) => {
  await page.goto('/');

  const png = await createPngBuffer(page);
  const importButton = page
    .locator('.home-welcome-actions')
    .getByRole('button', { name: 'Import', exact: true });

  const fileChooserPromise = page.waitForEvent('filechooser');
  await importButton.click();

  const fileChooser = await fileChooserPromise;

  await fileChooser.setFiles({
    name: 'pixel-pattern.png',
    mimeType: 'image/png',
    buffer: png,
  });

  await expect(page.locator('canvas.canvas')).toBeVisible();
  await expect(page.locator('.menubar-file input')).toHaveValue('pixel-pattern');
  await expect.poll(() => activeLayerThumbnailHasPixels(page)).toBe(true);
});

test('exports PNG and Aseprite files', async ({ page }) => {
  await createNewFile(page);
  await drawAtCanvasCenter(page);

  await page.locator('.menubar-export').click();

  const dialog = page.locator('dialog.export-dialog');
  await expect(dialog).toBeVisible();

  // PNG export
  await dialog.getByLabel('Format').click();
  // The format picked has a tick in front of its name.
  await page.getByRole('menuitem', { name: /PNG$/ }).click();

  const pngDownloadPromise = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Export', exact: true }).click();

  const pngDownload = await pngDownloadPromise;
  expect(pngDownload.suggestedFilename()).toMatch(/\.png$/i);

  const png = await readFile(await pngDownload.path());

  // PNG file signature.
  expect(png.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));

  // Aseprite export
  await dialog.getByLabel('Format').click();
  await page.getByRole('menuitem', { name: 'Aseprite', exact: true }).click();

  const asepriteDownloadPromise = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Export', exact: true }).click();

  const asepriteDownload = await asepriteDownloadPromise;
  expect(asepriteDownload.suggestedFilename()).toMatch(/\.aseprite$/i);

  const aseprite = await readFile(await asepriteDownload.path());

  // Aseprite file header magic.
  expect(aseprite.readUInt16LE(4)).toBe(0xa5e0);
});

test('exports several PNG sizes in one ZIP', async ({ page }) => {
  await createNewFile(page);
  await drawAtCanvasCenter(page);

  await page.locator('.menubar-export').click();

  const dialog = page.locator('dialog.export-dialog');
  await expect(dialog).toBeVisible();

  await dialog.getByLabel('Format').click();
  await page.getByRole('menuitem', { name: /PNG$/ }).click();

  await dialog.getByLabel('Several sizes').check();

  const drawingName = await page.locator('.menubar-file input').inputValue();

  const downloadPromise = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Export', exact: true }).click();

  const download = await downloadPromise;

  expect(download.suggestedFilename()).toBe(`${drawingName}.zip`);

  const archive = await readFile(await download.path());
  const entries = readStoredZipEntries(archive);

  const sizes = [16, 32, 180, 512];

  expect([...entries.keys()]).toEqual(sizes.map((size) => `${drawingName}-${size}.png`));

  for (const size of sizes) {
    const png = entries.get(`${drawingName}-${size}.png`);

    expect(png).toBeDefined();

    if (!png) {
      throw new Error(`Missing PNG with size ${size}`);
    }

    expect(png.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));

    expect(png.readUInt32BE(16)).toBe(size);
    expect(png.readUInt32BE(20)).toBe(size);
  }
});

test('opens an Aseprite file', async ({ page }) => {
  await createNewFile(page);

  // Open the Aseprite file through the regular File menu.
  const fileChooserPromise = page.waitForEvent('filechooser');
  await clickMenuItem(page, 'File', 'Open a .baipix file…');

  const fileChooser = await fileChooserPromise;

  await fileChooser.setFiles(
    fileURLToPath(new URL('../../tests/fixtures/aseprite/abcd.aseprite', import.meta.url)),
  );

  // Verify that the file was opened as a new document.
  await expect(page.locator('.menubar-file input')).toHaveValue('abcd');
  await expect(page.locator('canvas.canvas')).toBeVisible();

  // Verify that all four source layers are available in the editor.
  await expect.poll(() => getLayerNames(page)).toHaveLength(4);
  expect((await getLayerNames(page)).sort()).toEqual(['a', 'b', 'c', 'd']);
});

test('opens an Aseprite file from Import an image too', async ({ page }) => {
  await createNewFile(page);

  const fileChooserPromise = page.waitForEvent('filechooser');
  await clickMenuItem(page, 'File', 'Import an image…');
  const fileChooser = await fileChooserPromise;
  await fileChooser.setFiles(
    fileURLToPath(new URL('../../tests/fixtures/aseprite/abcd.aseprite', import.meta.url)),
  );

  await expect(page.locator('.menubar-file input')).toHaveValue('abcd');
  await expect.poll(() => getLayerNames(page)).toHaveLength(4);
});

test('opens a .piskel file from File menu with its layers and frame durations', async ({ page }) => {
  await createNewFile(page);

  // Arrange: build a minimal valid modelVersion 2 .piskel file in the browser
  const piskelJson = await page.evaluate(() => {
    // 4×2 sprite sheet with two 2×2 frames side by side
    const makeSheet = (first: string, second: string): string => {
      const canvas = document.createElement('canvas');
      canvas.width = 4;
      canvas.height = 2;

      const context = canvas.getContext('2d');
      if (!context) throw new Error('Could not create canvas context.');

      context.fillStyle = first;
      context.fillRect(0, 0, 2, 2);
      context.fillStyle = second;
      context.fillRect(2, 0, 2, 2);

      return canvas.toDataURL('image/png');
    };

    // Piskel stores each layer as a nested JSON string
    const makeLayer = (name: string, opacity: number, base64PNG: string): string =>
      JSON.stringify({
        name,
        opacity,
        frameCount: 2,
        chunks: [{ layout: [[0], [1]], base64PNG }],
      });

    // Layers are listed from bottom to top
    const layers = [
      makeLayer('Shadow', 0.5, makeSheet('#ff0000', '#00ff00')),
      makeLayer('Body', 1, makeSheet('#0000ff', '#ffff00')),
    ];

    const piskelFile = {
      modelVersion: 2,
      piskel: {
        name: 'Slime Walk',
        description: '',
        fps: 8,
        width: 2,
        height: 2,
        layers,
        hiddenFrames: [],
      },
    };

    return JSON.stringify(piskelFile);
  });

  // Act: open the file through the menu (start waiting before the click)
  const fileChooserPromise = page.waitForEvent('filechooser');
  await clickMenuItem(page, 'File', 'Open a .baipix file…');
  const fileChooser = await fileChooserPromise;

  await fileChooser.setFiles({
    name: 'slime.piskel',
    mimeType: 'application/json',
    buffer: Buffer.from(piskelJson),
  });

  // Assert: document name, canvas and layers (top layer first)
  await expect(page.locator('.menubar-file input')).toHaveValue('Slime Walk');
  await expect(page.locator('canvas.canvas')).toBeVisible();
  await expect.poll(() => getLayerNames(page)).toEqual(['Body', 'Shadow']);

  // Assert: timeline frames
  await page.locator('.animate-button').click();
  await expect(page.locator('.timeline-frame')).toHaveCount(2);
  await expect(page.locator('.timeline-count')).toHaveText('1 / 2');

  // Assert: frame durations (8 fps = 125 ms per frame)
  const saved = await page.evaluate(() =>
    (window as unknown as { baipix: { save(): string } }).baipix.save(),
  );
  const durations = [...saved.matchAll(/"duration":\s*(\d+)/g)].map((match) => Number(match[1]));

  expect(durations).toEqual([125, 125]);
});

test('imports a sprite sheet as animation frames from File menu', async ({ page }) => {
  await createNewFile(page);

  // Arrange: generate an 8×4 PNG with two 4×4 frames side by side
  const pngBytes = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 8;
    canvas.height = 4;

    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not create canvas context.');

    // Frame 1: red
    context.fillStyle = '#ff0000';
    context.fillRect(0, 0, 4, 4);

    // Frame 2: blue
    context.fillStyle = '#0000ff';
    context.fillRect(4, 0, 4, 4);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Failed to encode PNG.');

    // Return plain numbers so the bytes can be passed from the browser to the test
    const bytes = new Uint8Array(await blob.arrayBuffer());

    return Array.from(bytes);
  });

  // Act: choose the file through the menu (start waiting before the click)
  const fileChooserPromise = page.waitForEvent('filechooser');
  await clickMenuItem(page, 'File', 'Import a sprite sheet…');
  const fileChooser = await fileChooserPromise;

  await fileChooser.setFiles({
    name: 'sheet.png',
    mimeType: 'image/png',
    buffer: Buffer.from(pngBytes),
  });

  // Act: split the sheet into 2 columns (cell width becomes 4 automatically)
  const dialog = page.locator('dialog.sprite-sheet-dialog');
  await expect(dialog).toBeVisible();

  await dialog.getByLabel('Columns').fill('2');
  await dialog.getByRole('button', { name: 'Import 2 frames' }).click();
  await expect(dialog).toBeHidden();

  // Assert: the timeline contains both imported frames
  await page.locator('.animate-button').click();
  await expect(page.locator('.timeline-frame')).toHaveCount(2);
  await expect(page.locator('.timeline-count')).toHaveText('1 / 2');
});

test('imports a sprite sheet with its JSON, each frame keeping its duration', async ({ page }) => {
  await createNewFile(page);

  // Arrange: generate an 8×4 PNG with two 4×4 frames side by side
  const pngBytes = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 8;
    canvas.height = 4;

    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not create canvas context.');

    // Frame 1: red
    context.fillStyle = '#ff0000';
    context.fillRect(0, 0, 4, 4);

    // Frame 2: blue
    context.fillStyle = '#0000ff';
    context.fillRect(4, 0, 4, 4);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Failed to encode PNG.');

    // Return plain numbers so the bytes can be passed from the browser to the test
    const bytes = new Uint8Array(await blob.arrayBuffer());

    return Array.from(bytes);
  });

  // Arrange: describe each frame's position and duration (ms)
  const sheetData = {
    frames: {
      'walk 0': { frame: { x: 0, y: 0, w: 4, h: 4 }, duration: 80 },
      'walk 1': { frame: { x: 4, y: 0, w: 4, h: 4 }, duration: 280 },
    },
  };

  // Act: choose both files through the menu (start waiting before the click)
  const fileChooserPromise = page.waitForEvent('filechooser');
  await clickMenuItem(page, 'File', 'Import a sprite sheet…');
  const fileChooser = await fileChooserPromise;

  await fileChooser.setFiles([
    { name: 'walk.png', mimeType: 'image/png', buffer: Buffer.from(pngBytes) },
    { name: 'walk.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(sheetData)) },
  ]);

  // Act: confirm the import
  const dialog = page.locator('dialog.sprite-sheet-dialog');
  await expect(dialog).toContainText('2 frames from walk.json');

  await dialog.getByRole('button', { name: 'Import 2 frames' }).click();
  await expect(dialog).toBeHidden();

  // Assert: the saved file keeps each frame's duration
  const saved = await page.evaluate(() =>
    (window as unknown as { baipix: { save(): string } }).baipix.save(),
  );
  const durations = [...saved.matchAll(/"duration":\s*(\d+)/g)].map((match) => Number(match[1]));

  expect(durations).toEqual([80, 280]);
});

test('shares a drawing as a link and opens it in a new workspace', async ({ page, context, browser }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await createNewFile(page);

  const layerPanel = page.locator('aside.panel-left');
  await layerPanel.getByRole('button', { name: 'New layer' }).click();
  await expect.poll(() => getLayerNames(page)).toEqual(['Layer 2', 'Layer 1']);

  await clickMenuItem(page, 'File', 'Share link');
  await expect(page.getByText('Share link copied to clipboard.')).toBeVisible();

  const shareUrl = await page.evaluate(() => navigator.clipboard.readText());
  expect(shareUrl).toContain('#share=');

  const sharedContext = await browser.newContext({
    baseURL: new URL(page.url()).origin,
    locale: 'en-US',
  });

  try {
    const sharedPage = await sharedContext.newPage();
    await sharedPage.goto(shareUrl);
    await expect(sharedPage.locator('canvas.canvas')).toBeVisible();

    await expect.poll(() => getLayerNames(sharedPage)).toEqual(['Layer 2', 'Layer 1']);
    expect(sharedPage.url()).not.toContain('#share=');
  } finally {
    await sharedContext.close();
  }
});
