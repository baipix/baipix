import { beforeEach, describe, expect, it, vi } from 'vitest';

import { pack, toHex } from '../src/engine/color';
import { createDocument, createLayer } from '../src/engine/document';
import type { Editor } from '../src/engine/editor';
import { addFrame } from '../src/engine/frames';
import { createActions } from '../src/ui/actions';

const RED = pack(255, 0, 0);
const BLUE = pack(0, 0, 255);
const GREEN = pack(0, 255, 0);
const YELLOW = pack(255, 255, 0);
const BACKGROUND = pack(20, 30, 40);

const mocks = vi.hoisted(() => ({
  zipFiles: [] as Array<{ name: string; data: Uint8Array }>,
  savedFiles: [] as Array<{ filename: string; data: Blob | string; mime: string }>,
  toast: vi.fn(),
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
  toast: mocks.toast,
  uiStore: { get: () => mocks.ui },
}));

function setup(doc: ReturnType<typeof createDocument>, boards = [doc]) {
  const editor = {
    getState: () => ({ doc }),
    fileBoards: () => boards,
  } as unknown as Editor;

  return createActions(editor);
}

function readText(data: Blob | string | Uint8Array): string {
  if (data instanceof Uint8Array) return new TextDecoder().decode(data);
  return typeof data === 'string' ? data : '';
}

beforeEach(() => {
  mocks.zipFiles = [];
  mocks.savedFiles = [];
  mocks.ui.exportBackground = false;
  vi.clearAllMocks();
});

describe('Animated SVG export actions', () => {
  it('downloads one SVG file with the SVG MIME type', async () => {
    const doc = createDocument('Sprite', 2, 1, 'art');
    doc.render.pixelSize = 1;
    doc.layers[0].pixels.set([RED, 0]);
    const before = doc.activeFrame;

    await setup(doc).exportImage('animated-svg');

    expect(mocks.savedFiles).toHaveLength(1);
    expect(mocks.savedFiles[0]).toMatchObject({ filename: 'Sprite.svg', mime: 'image/svg+xml' });
    expect(readText(mocks.savedFiles[0].data)).toContain(toHex(RED));
    expect(doc.activeFrame).toBe(before);
  });

  it('exports the active layer across all frames', async () => {
    const doc = createDocument('Layers', 1, 1, 'bottom');
    const top = createLayer('top', 1, 1);

    doc.render.pixelSize = 1;
    doc.layers[0].pixels[0] = RED;
    top.pixels[0] = BLUE;
    doc.layers.push(top);
    doc.activeLayer = 1;

    addFrame(doc, 0);
    doc.layers[0].pixels[0] = YELLOW;
    doc.layers[1].pixels[0] = GREEN;

    await setup(doc).exportImage('animated-svg', true);
    const svg = readText(mocks.savedFiles[0].data);

    expect(svg).toContain('<g class="f f0">');
    expect(svg).toContain('<g class="f f1">');
    expect(svg).toContain(toHex(BLUE));
    expect(svg).toContain(toHex(GREEN));
    expect(svg).not.toContain(toHex(RED));
    expect(svg).not.toContain(toHex(YELLOW));
  });

  it('passes the include-background option to the exporter', async () => {
    const doc = createDocument('With background', 2, 1, 'art');
    doc.render.pixelSize = 1;
    doc.background = BACKGROUND;
    doc.backgroundVisible = true;
    doc.layers[0].pixels[0] = RED;
    mocks.ui.exportBackground = true;

    await setup(doc).exportImage('animated-svg');

    const svg = readText(mocks.savedFiles[0].data);
    expect(svg).toContain(`<rect width="2" height="1" fill="${toHex(BACKGROUND)}"/>`);
  });

  it('notifies when pixel size is shrunk for large boards', async () => {
    const doc = createDocument('Huge', 1024, 1, 'art');
    doc.render.pixelSize = 32;
    doc.layers[0].pixels[0] = RED;

    await setup(doc).exportImage('animated-svg');

    expect(mocks.toast).toHaveBeenCalledWith(expect.stringContaining('8'));
  });

  it('puts every animated board in a ZIP as a separate SVG file', async () => {
    const first = createDocument('Same', 1, 1, 'art');
    first.render.pixelSize = 1;
    first.layers[0].pixels[0] = RED;

    addFrame(first, 0);
    first.layers[0].pixels[0] = BLUE;

    first.frames![0].duration = 100;
    first.frames![1].duration = 200;

    const second = createDocument('Same', 1, 1, 'art');
    second.render.pixelSize = 1;
    second.layers[0].pixels[0] = GREEN;

    addFrame(second, 0);
    second.layers[0].pixels[0] = YELLOW;

    second.frames![0].duration = 100;
    second.frames![1].duration = 300;

    await setup(first, [first, second]).exportAllBoards('animated-svg');

    expect(mocks.zipFiles.map(({ name }) => name)).toEqual(['Same.svg', 'Same 2.svg']);

    const firstSvg = readText(mocks.zipFiles[0].data);
    const secondSvg = readText(mocks.zipFiles[1].data);

    // First board
    expect(firstSvg).toContain('animation-duration: 0.3s;');
    expect(firstSvg).toContain('@keyframes k0');
    expect(firstSvg).toContain('@keyframes k1');
    expect(firstSvg).toContain('<g class="f f0">');
    expect(firstSvg).toContain('<g class="f f1">');
    expect(firstSvg).toContain(toHex(RED));
    expect(firstSvg).toContain(toHex(BLUE));
    expect(firstSvg).not.toContain(toHex(GREEN));
    expect(firstSvg).not.toContain(toHex(YELLOW));

    // Second board
    expect(secondSvg).toContain('animation-duration: 0.4s;');
    expect(secondSvg).toContain('@keyframes k0');
    expect(secondSvg).toContain('@keyframes k1');
    expect(secondSvg).toContain('<g class="f f0">');
    expect(secondSvg).toContain('<g class="f f1">');
    expect(secondSvg).toContain(toHex(GREEN));
    expect(secondSvg).toContain(toHex(YELLOW));
    expect(secondSvg).not.toContain(toHex(RED));
    expect(secondSvg).not.toContain(toHex(BLUE));

    expect(mocks.savedFiles).toMatchObject([{ filename: 'Same.zip', mime: 'application/zip' }]);
  });
});
