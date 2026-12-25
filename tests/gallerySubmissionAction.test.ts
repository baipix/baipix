import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createDocument } from '../src/engine/document';
import type { Editor } from '../src/engine/editor';
import { saveFile } from '../src/io/download';
import { createActions } from '../src/ui/actions';
import { openDialog } from '../src/ui/uiStore';

const mocks = vi.hoisted(() => ({
  saveResult: 'saved' as 'saved' | 'cancelled' | 'busy',
}));

vi.mock('../src/io/download', () => ({
  safeFileName: (name: string) =>
    name
      .trim()
      .replace(/[\\/:*?"<>|]+/g, '-')
      .slice(0, 80) || 'pixel-art',

  saveFile: vi.fn(async () => mocks.saveResult),
}));

vi.mock('../src/ui/uiStore', () => ({
  openDialog: vi.fn(),
  toast: vi.fn(),
  uiStore: {
    get: () => ({}),
  },
}));

function setup() {
  const doc = createDocument('Knight', 16, 16, 'base');

  const editor = {
    getState: () => ({ doc }),
    fileBoards: () => [doc],
  } as unknown as Editor;

  return createActions(editor);
}

beforeEach(() => {
  mocks.saveResult = 'saved';
  vi.clearAllMocks();
});

describe('sendToGallery', () => {
  it.each(['cancelled', 'busy'] as const)(
    'does not open the dialog when the download returns %s',
    async (result) => {
      mocks.saveResult = result;

      const actions = setup();
      await actions.sendToGallery();

      expect(saveFile).toHaveBeenCalledOnce();
      expect(openDialog).not.toHaveBeenCalled();
    },
  );

  it('opens the dialog after a successful download', async () => {
    const actions = setup();
    await actions.sendToGallery();

    expect(openDialog).toHaveBeenCalledWith({
      type: 'sendToGallery',
      name: 'Knight',
      size: '16×16',
    });
  });
});
