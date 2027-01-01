import { beforeEach, describe, expect, it, vi } from 'vitest';

import { pack } from '../src/engine/color';
import { flatten } from '../src/engine/composite';
import { createDocument, createLayer, type PixelDoc } from '../src/engine/document';
import type { Editor } from '../src/engine/editor';
import { createActions } from '../src/ui/actions';

const RED = pack(255, 0, 0);
const BLUE = pack(0, 0, 255);

const mocks = vi.hoisted(() => ({
  zipFiles: [] as Array<{ name: string; data: Uint8Array }>,

  savedFiles: [] as Array<{
    filename: string;
    data: Blob | string;
    mime: string;
  }>,

  ui: {
    exportTileWidth: 1,
    exportTileHeight: 1,
    exportTileDrop: true,
    exportBackground: false,
    exportSheetColumns: null as number | null,
  },
}));

vi.mock('../src/io/png', () => ({
  fitCanvasToSquare: vi.fn(
    (source: HTMLCanvasElement, size: number, background = 0) =>
      ({
        source,
        width: size,
        height: size,
        background,
      }) as unknown as HTMLCanvasElement,
  ),
  padCanvas: vi.fn((canvas: HTMLCanvasElement) => canvas),
  renderToCanvas: vi.fn(
    (
      pixels: Uint32Array,
      docWidth: number,
      docHeight: number,
      geometry: { pixelSize: number; gap: number; width: number; height: number },
      background = 0,
    ) =>
      ({
        pixels: Array.from(pixels),
        docWidth,
        docHeight,
        geometry,
        background,
      }) as unknown as HTMLCanvasElement,
  ),

  canvasToBlob: vi.fn(async (canvas: HTMLCanvasElement) => {
    return new Blob([JSON.stringify(canvas)]);
  }),
}));

vi.mock('../src/io/zip', () => ({
  zip: vi.fn((files: Array<{ name: string; data: Uint8Array }>) => {
    mocks.zipFiles = files.map(({ name, data }) => ({
      name,
      data: data.slice(),
    }));

    return new Uint8Array([0x50, 0x4b, 0x03, 0x04]);
  }),
}));

vi.mock('../src/io/download', () => ({
  safeFileName: (name: string) =>
    name
      .trim()
      .replace(/[\\/:*?"<>|]+/g, '-')
      .slice(0, 80) || 'pixel-art',

  saveFile: vi.fn(async (filename: string, data: Blob | string, mime = 'application/octet-stream') => {
    mocks.savedFiles.push({ filename, data, mime });
    return 'saved';
  }),
}));

vi.mock('../src/ui/uiStore', () => ({
  openDialog: vi.fn(),
  toast: vi.fn(),
  PNG_EXPORT_SIZES: [16, 32, 180, 512],
  uiStore: {
    get: () => mocks.ui,
  },
}));

interface MockCanvas {
  pixels: number[];
  docWidth: number;
  docHeight: number;
  geometry: { pixelSize: number; gap: number; width: number; height: number };
  background: number;
}

/** A board with a sprite layer and a blue guide layer over it, as in guideLayer.test.ts. */
function board(name = 'Walk'): PixelDoc {
  const doc = createDocument(name, 2, 1, 'base');
  doc.render.pixelSize = 1;
  doc.render.gap = 0;
  doc.layers[0].name = 'Sprite';
  doc.layers[0].pixels[0] = RED;
  const guide = createLayer('Ground line', doc.width, doc.height);
  guide.pixels[1] = BLUE;
  guide.guide = true;
  doc.layers.push(guide);
  doc.layerCounter = 2;
  return doc;
}

function setup(doc: PixelDoc, boards = [doc]) {
  const editor = {
    getState: () => ({ doc }),
    fileBoards: () => boards,
    // The real editor's flatten, on the same document the actions see.
    flatten: (options?: Parameters<typeof flatten>[1]) => flatten(doc, options),
  } as unknown as Editor;

  return { actions: createActions(editor), doc };
}

function decodeCanvas(data: Uint8Array): MockCanvas {
  return JSON.parse(new TextDecoder().decode(data)) as MockCanvas;
}

beforeEach(() => {
  mocks.zipFiles = [];
  mocks.savedFiles = [];
  vi.clearAllMocks();
});

describe('the tileset export', () => {
  it('leaves guide layers out of the tile sheet', async () => {
    const { actions } = setup(board());
    await actions.exportTileset();

    expect(mocks.zipFiles.map(({ name }) => name)).toEqual(['Walk.png', 'Walk.tsj', 'Walk.tmj']);

    const sheet = decodeCanvas(mocks.zipFiles[0].data);

    // The sprite's red is a tile; the guide's blue never reaches the sheet.
    expect(sheet.pixels).toContain(RED);
    expect(sheet.pixels).not.toContain(BLUE);
  });
});

describe('the all-boards PNG zip', () => {
  it("leaves guide layers out of each board's PNG", async () => {
    const { actions } = setup(board());
    await actions.exportAllBoards('png');

    expect(mocks.zipFiles.map(({ name }) => name)).toEqual(['Walk.png']);

    const png = decodeCanvas(mocks.zipFiles[0].data);

    expect(png.pixels).toEqual([RED, 0]);
    expect(png.pixels).not.toContain(BLUE);

    expect(mocks.savedFiles).toHaveLength(1);
    expect(mocks.savedFiles[0]).toMatchObject({
      filename: 'Walk.zip',
      mime: 'application/zip',
    });
  });
});

describe('the multi-size PNG export', () => {
  it('exports selected square PNGs in one ZIP', async () => {
    const { actions } = setup(board('Icon'));

    await actions.exportPngAtSizes([16, 180]);

    expect(mocks.zipFiles.map(({ name }) => name)).toEqual(['Icon-16.png', 'Icon-180.png']);

    const first = JSON.parse(new TextDecoder().decode(mocks.zipFiles[0].data));
    const second = JSON.parse(new TextDecoder().decode(mocks.zipFiles[1].data));

    expect(first).toMatchObject({ width: 16, height: 16 });
    expect(second).toMatchObject({ width: 180, height: 180 });

    expect(mocks.savedFiles).toHaveLength(1);

    expect(mocks.savedFiles[0]).toMatchObject({
      filename: 'Icon.zip',
      mime: 'application/zip',
    });
  });
});
