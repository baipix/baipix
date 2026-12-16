import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createDocument } from '../src/engine/document';
import { encodeShareUrl } from '../src/io/shareLink';
import { fileToJson } from '../src/storage/fileFormat';

const toast = vi.fn();
vi.mock('../src/ui/uiStore', () => ({ toast }));

const { openFromUrl } = await import('../src/ui/openFromUrl');

beforeEach(() => {
  toast.mockReset();
  vi.stubGlobal('location', {
    href: 'https://baipix.app/app/?open=/gallery/sunset.baipix',
    origin: 'https://baipix.app',
    pathname: '/app/',
    search: '?open=/gallery/sunset.baipix',
    hash: '',
  });
  vi.stubGlobal('history', { replaceState: vi.fn() });
});

describe('openFromUrl', () => {
  it('reports a clear error when a gallery example cannot be fetched offline', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Promise.reject(new Error('offline'))),
    );

    await expect(openFromUrl({ addDocuments: vi.fn() } as never)).resolves.toBe(false);
    expect(toast).toHaveBeenCalledWith('This example cannot be opened without a connection.');
  });

  it('keeps the invalid-file error for a fetched file with invalid contents', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, text: async () => '{"not":"a baipix file"}' })),
    );

    await expect(openFromUrl({ addDocuments: vi.fn() } as never)).resolves.toBe(false);
    expect(toast).toHaveBeenCalledWith('This is not a valid .baipix file.');
  });

  it('opens a valid drawing from the #share= hash and clears the hash', async () => {
    const documentName = 'Shared Sprite';
    const doc = createDocument(documentName, 4, 4);
    const encoded = await encodeShareUrl(fileToJson([doc]), 'https://baipix.app/app/');

    expect(encoded.ok).toBe(true);
    if (!encoded.ok) return;

    const hash = encoded.url.slice(encoded.url.indexOf('#'));
    const replaceState = vi.fn();

    vi.stubGlobal('location', {
      href: encoded.url,
      origin: 'https://baipix.app',
      pathname: '/app/',
      search: '',
      hash,
    });

    vi.stubGlobal('history', { replaceState });

    const addDocuments = vi.fn();
    await expect(openFromUrl({ addDocuments } as never)).resolves.toBe(true);

    expect(replaceState).toHaveBeenCalledWith(undefined, '', '/app/');
    expect(addDocuments).toHaveBeenCalledTimes(1);
    expect(addDocuments.mock.calls[0][0][0].name).toBe(documentName);
    expect(toast).toHaveBeenCalledWith(`${documentName} opened.`);
  });

  it('reports an error when the #share= hash is corrupted', async () => {
    const payload = 'not-valid-data';

    vi.stubGlobal('location', {
      href: `https://baipix.app/app/#share=${payload}`,
      origin: 'https://baipix.app',
      pathname: '/app/',
      search: '',
      hash: `#share=${payload}`,
    });

    const addDocuments = vi.fn();
    await expect(openFromUrl({ addDocuments } as never)).resolves.toBe(false);

    expect(toast).toHaveBeenCalledWith('This share link is invalid or corrupted.');
  });
});
