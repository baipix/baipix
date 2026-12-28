import { expect, test, type Page } from '@playwright/test';
import type { AgentApi } from '../../src/agent/api';

declare global {
  interface Window {
    baipix?: AgentApi;
  }
}

interface ScreenBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

const RED: [number, number, number] = [255, 0, 0];
const BLUE: [number, number, number] = [0, 0, 255];

/** Finds the CSS-pixel bounding box of an exact solid RGB color on the main canvas. */
async function findColorBox(page: Page, target: [number, number, number]): Promise<ScreenBox> {
  const canvasBox = await page.locator('canvas.canvas').boundingBox();
  if (!canvasBox) throw new Error('Canvas is not visible.');

  const bounds = await page.evaluate(([r, g, b]) => {
    const canvas = document.querySelector<HTMLCanvasElement>('canvas.canvas');
    if (!canvas) throw new Error('Canvas element not found.');

    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');

    const { width, height } = canvas;
    const dpr = window.devicePixelRatio || 1;
    const data = ctx.getImageData(0, 0, width, height).data;

    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        if (data[i] !== r || data[i + 1] !== g || data[i + 2] !== b || data[i + 3] !== 255) continue;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }

    if (maxX < 0) return null;

    return {
      x: minX / dpr,
      y: minY / dpr,
      w: (maxX - minX + 1) / dpr,
      h: (maxY - minY + 1) / dpr,
    };
  }, target);

  if (!bounds) {
    throw new Error(`Could not find rgb(${target.join(',')}) on the canvas.`);
  }

  return {
    x: canvasBox.x + bounds.x,
    y: canvasBox.y + bounds.y,
    w: bounds.w,
    h: bounds.h,
  };
}

/** Drags the mouse linearly from one screen point to another. */
async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }, steps = 8) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps });
  await page.mouse.up();
}

/** Opens the editor with two 16×16 boards side by side, filled red and blue for locating them. */
async function setupTwoBoards(page: Page) {
  await page.goto('/');
  await expect(page.locator('.home-welcome-actions')).toBeVisible();

  await page.evaluate(() => {
    const api = window.baipix!;
    api.newFile(16, 16, 'First');
    api.rect(0, 0, 16, 16, { color: '#ff0000', options: { filled: true } });
    api.duplicateBoard('Second');
    api.rect(0, 0, 16, 16, { color: '#0000ff', options: { filled: true } });
    api.selectBoard('First');
    api.setTool('move');
  });

  await expect(page.locator('canvas.canvas')).toBeVisible();

  // Zoom out so both boards and empty canvas around them fit comfortably in view.
  await page.locator('.zoom-button').click();
  await page.getByRole('menuitem', { name: /800\s*%/ }).click();
}

async function readBoardPlaces(page: Page) {
  return page.evaluate(() => window.baipix!.boards().map((b) => ({ name: b.name, x: b.x, y: b.y })));
}

test('selects two boards with a marquee, moves them together by label, and undoes in one step', async ({
  page,
}) => {
  await setupTwoBoards(page);
  const initial = await readBoardPlaces(page);

  const first = await findColorBox(page, RED);
  const second = await findColorBox(page, BLUE);

  // Drag a marquee starting on the empty canvas outside both boards.
  await drag(
    page,
    { x: first.x - 24, y: first.y - 24 },
    { x: second.x + second.w + 24, y: second.y + second.h + 24 },
  );

  await expect(page.locator('.panel-left .board-item.is-active')).toHaveCount(2);

  // Drag the first board by its left-aligned label (drawn just above its top-left edge).
  const labelPoint = { x: first.x + 12, y: first.y - 10 };
  await drag(page, labelPoint, { x: labelPoint.x, y: labelPoint.y + 40 });

  const moved = await readBoardPlaces(page);
  const dy0 = moved[0].y - initial[0].y;
  const dy1 = moved[1].y - initial[1].y;
  expect(dy0).toBeGreaterThan(0);
  expect(dy1).toBe(dy0);
  expect(moved[0].x - initial[0].x).toBe(moved[1].x - initial[1].x);
  await expect(page.locator('.panel-left .board-item.is-active')).toHaveCount(2);

  // One Undo puts both boards back where they started.
  await page.keyboard.press('ControlOrMeta+z');
  expect(await readBoardPlaces(page)).toEqual(initial);
});

test('moves marquee-selected boards together by body with the Board tool and undoes in one step', async ({
  page,
}) => {
  await setupTwoBoards(page);
  const initial = await readBoardPlaces(page);

  const first = await findColorBox(page, RED);
  const second = await findColorBox(page, BLUE);

  await drag(
    page,
    { x: first.x - 24, y: first.y - 24 },
    { x: second.x + second.w + 24, y: second.y + second.h + 24 },
  );
  await expect(page.locator('.panel-left .board-item.is-active')).toHaveCount(2);

  await page.evaluate(() => window.baipix!.setTool('board'));

  // Drag the second board by its body.
  const bodyPoint = { x: second.x + second.w / 2, y: second.y + second.h / 2 };
  await drag(page, bodyPoint, { x: bodyPoint.x, y: bodyPoint.y + 40 });

  const moved = await readBoardPlaces(page);
  const dy0 = moved[0].y - initial[0].y;
  const dy1 = moved[1].y - initial[1].y;
  expect(dy0).toBeGreaterThan(0);
  expect(dy1).toBe(dy0);
  expect(moved[0].x - initial[0].x).toBe(moved[1].x - initial[1].x);
  await expect(page.locator('.panel-left .board-item.is-active')).toHaveCount(2);

  await page.keyboard.press('ControlOrMeta+z');
  expect(await readBoardPlaces(page)).toEqual(initial);
});
