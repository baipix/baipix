import { beforeEach, describe, expect, it, vi } from 'vitest';

import { pack } from '../src/engine/color';
import { createDocument, createLayer } from '../src/engine/document';
import { addFrame } from '../src/engine/frames';
import type { Editor } from '../src/engine/editor';
import { createActions } from '../src/ui/actions';

const RED = pack(255, 0, 0);
const BLUE = pack(0, 0, 255);
const GREEN = pack(0, 255, 0);
const YELLOW = pack(255, 255, 0);
const BACKGROUND = pack(20, 30, 40);

const mocks = vi.hoisted(() => ({
  zipFiles: [] as Array<{ name: string; data: Uint8Array }>,
  savedFiles: [] as Array<{ filename: string; data: Blob | string; mime: string }>,
  ui: { exportBackground: false },
}));

vi.mock('../src/io/zip', () => ({
  zip: vi.fn((files: Array<{ name: string; data: Uint8Array }>) => {
    mocks.zipFiles = files.map(({ name, data }) => ({ name, data: data.slice() }));
    return new Uint8Array([0x50, 0x4b, 0x03, 0x04]);
  }),
}));

vi.mock('../src/io/download', () => ({
  safeFileName: (name: string) => name.trim() || 'pixel-art',
  saveFile: vi.fn(async (filename: string, data: Blob | string, mime = 'application/octet-stream') => {
    mocks.savedFiles.push({ filename, data, mime });
    return 'saved';
  }),
}));

vi.mock('../src/ui/uiStore', () => ({
  openDialog: vi.fn(),
  toast: vi.fn(),
  uiStore: { get: () => mocks.ui },
}));

function setup(doc: ReturnType<typeof createDocument>, boards = [doc]) {
  const editor = {
    getState: () => ({ doc }),
    fileBoards: () => boards,
  } as unknown as Editor;

  return createActions(editor);
}

function readJson(data: Blob | string | Uint8Array) {
  if (data instanceof Uint8Array) return JSON.parse(new TextDecoder().decode(data));
  return JSON.parse(typeof data === 'string' ? data : '');
}

beforeEach(() => {
  mocks.zipFiles = [];
  mocks.savedFiles = [];
  mocks.ui.exportBackground = false;
  vi.clearAllMocks();
});

describe('Lottie export actions', () => {
  it('downloads one JSON file with the Lottie MIME type', async () => {
    const doc = createDocument('Sprite', 2, 1, 'art');
    doc.render.pixelSize = 1;
    doc.layers[0].pixels.set([RED, 0]);
    const before = doc.activeFrame;

    await setup(doc).exportImage('lottie');

    expect(mocks.savedFiles).toHaveLength(1);
    expect(mocks.savedFiles[0]).toMatchObject({ filename: 'Sprite.json', mime: 'application/json' });
    expect(readJson(mocks.savedFiles[0].data)).toMatchObject({
      v: '5.7.0',
      ver: 10001,
      fr: 100,
      w: 2,
      h: 1,
    });
    expect(doc.activeFrame).toBe(before);
  });

  it('exports only the active layer', async () => {
    const doc = createDocument('Layers', 1, 1, 'bottom');
    const top = createLayer('top', 1, 1);
    top.pixels[0] = BLUE;
    doc.layers[0].pixels[0] = RED;
    doc.layers.push(top);
    doc.activeLayer = 1;

    await setup(doc).exportImage('lottie', true);

    const json = readJson(mocks.savedFiles[0].data);
    expect(json.layers[0].shapes).toHaveLength(1);
    expect(json.layers[0].shapes[0].it.find((shape: { ty: string }) => shape.ty === 'fl').c.k).toEqual([
      0, 0, 1, 1,
    ]);
  });

  it('exports the active layer across all frames', async () => {
    const doc = createDocument('Layers', 1, 1, 'bottom');
    const top = createLayer('top', 1, 1);

    doc.layers[0].pixels[0] = RED;
    top.pixels[0] = BLUE;
    doc.layers.push(top);
    doc.activeLayer = 1;

    addFrame(doc, 0);

    doc.layers[0].pixels[0] = YELLOW;
    doc.layers[1].pixels[0] = GREEN;

    await setup(doc).exportImage('lottie', true);
    const json = readJson(mocks.savedFiles[0].data);

    expect(json.layers).toHaveLength(2);

    const fillColors = json.layers.map(
      (layer: { shapes: Array<{ it: Array<{ ty: string; c?: { k: number[] } }> }> }) => {
        expect(layer.shapes).toHaveLength(1);
        return layer.shapes[0].it.find((shape) => shape.ty === 'fl')?.c?.k;
      },
    );

    expect(fillColors).toEqual([
      [0, 0, 1, 1],
      [0, 1, 0, 1],
    ]);
  });

  it('passes the include-background option to the exporter', async () => {
    const doc = createDocument('With background', 2, 1, 'art');
    doc.render.pixelSize = 1;
    doc.background = BACKGROUND;
    doc.backgroundVisible = true;
    doc.layers[0].pixels[0] = RED;
    mocks.ui.exportBackground = true;

    await setup(doc).exportImage('lottie');

    const json = readJson(mocks.savedFiles[0].data);
    expect(json.layers[0].shapes).toHaveLength(2);

    const shapes = json.layers[0].shapes;
    expect(shapes[shapes.length - 1].it[0].s.k).toEqual([2, 1]);
  });

  it('puts every board in a ZIP as a separate JSON file', async () => {
    const first = createDocument('Same', 1, 1, 'art');
    const second = createDocument('Same', 1, 1, 'art');

    await setup(first, [first, second]).exportAllBoards('lottie');

    expect(mocks.zipFiles.map(({ name }) => name)).toEqual(['Same.json', 'Same 2.json']);
    expect(readJson(mocks.zipFiles[0].data)).toMatchObject({ fr: 100, layers: [{ ty: 4 }] });
    expect(mocks.savedFiles).toMatchObject([{ filename: 'Same.zip', mime: 'application/zip' }]);
  });
});
