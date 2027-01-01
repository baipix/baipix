import { beforeEach, describe, expect, it, vi } from 'vitest';

import { pack, toHex } from '../src/engine/color';
import { flattenFrame } from '../src/engine/composite';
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
  ui: { exportBackground: false },
}));

vi.mock('../src/ui/uiStore', () => ({
  openDialog: vi.fn(),
  toast: vi.fn(),
  uiStore: { get: () => mocks.ui },
}));

function setup(doc: ReturnType<typeof createDocument>) {
  const editor = {
    getState: () => ({ doc }),
    fileBoards: () => [doc],
    flatten: (opts?: Parameters<typeof flattenFrame>[2]) => flattenFrame(doc, doc.activeFrame ?? 0, opts),
  } as unknown as Editor;

  return createActions(editor);
}

beforeEach(() => {
  mocks.ui.exportBackground = false;
  vi.clearAllMocks();
});

describe('Animated CSS code preview actions', () => {
  it('keeps static CSS for a single-frame board', () => {
    const doc = createDocument('Still', 2, 1, 'art');
    doc.render.pixelSize = 1;
    doc.layers[0].pixels.set([RED, 0]);

    const css = setup(doc).codePreview('css', false);

    expect(css).toContain('.still {');
    expect(css).not.toContain('@keyframes');
    expect(css).not.toContain('animation:');
  });

  it('returns animated CSS with keyframes and reduced motion for multi-frame boards', () => {
    const doc = createDocument('Bounce', 1, 1, 'art');
    doc.render.pixelSize = 1;
    doc.layers[0].pixels[0] = RED;

    addFrame(doc, 0);
    doc.layers[0].pixels[0] = BLUE;
    doc.frames![0].duration = 100;
    doc.frames![1].duration = 300;

    const css = setup(doc).codePreview('css', false);

    expect(css).toContain('animation: bounce-play 0.4s steps(1, end) infinite;');
    expect(css).toContain('0% { background-position-x: 0%; }');
    expect(css).toContain('25% { background-position-x: 100%; }');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toContain(toHex(RED));
    expect(css).toContain(toHex(BLUE));
  });

  it('excludes other layers and background when onlyActiveLayer is enabled', () => {
    const doc = createDocument('Layers', 1, 1, 'bottom');
    const top = createLayer('top', 1, 1);

    doc.render.pixelSize = 1;
    doc.background = BACKGROUND;
    doc.backgroundVisible = true;
    doc.layers[0].pixels[0] = RED;
    top.pixels[0] = BLUE;
    doc.layers.push(top);
    doc.activeLayer = 1;

    addFrame(doc, 0);
    doc.layers[0].pixels[0] = YELLOW;
    doc.layers[1].pixels[0] = GREEN;
    mocks.ui.exportBackground = true;

    const css = setup(doc).codePreview('css', true);

    expect(css).toContain(toHex(BLUE));
    expect(css).toContain(toHex(GREEN));
    expect(css).not.toContain(toHex(RED));
    expect(css).not.toContain(toHex(YELLOW));
    expect(css).not.toContain(toHex(BACKGROUND));
  });

  it('includes the board background when exportBackground is enabled', () => {
    const doc = createDocument('Bg', 1, 1, 'art');
    doc.render.pixelSize = 1;
    doc.background = BACKGROUND;
    doc.backgroundVisible = true;
    doc.layers[0].pixels[0] = RED;

    addFrame(doc, 0);
    doc.layers[0].pixels[0] = BLUE;
    mocks.ui.exportBackground = true;

    const css = setup(doc).codePreview('css', false);

    expect(css).toContain(encodeURIComponent(toHex(BACKGROUND)));
  });
});
