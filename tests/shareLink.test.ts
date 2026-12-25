import { describe, expect, it } from 'vitest';

import { createDocument } from '../src/engine/document';
import { fileFromJson, fileToJson } from '../src/storage/fileFormat';
import {
  MAX_SHARE_URL_LENGTH,
  SHARE_HASH_PREFIX,
  decodeSharePayload,
  encodeShareUrl,
  extractSharePayload,
  fromBase64Url,
  toBase64Url,
} from '../src/io/shareLink';

describe('Share Link', () => {
  it('round-trips base64url bytes', () => {
    const originalBytes = new Uint8Array([0, 1, 2, 62, 63, 250, 251, 255]);

    const encoded = toBase64Url(originalBytes);
    const decodedBytes = fromBase64Url(encoded);

    expect(encoded).not.toMatch(/[+/=]/);
    expect(decodedBytes).toEqual(originalBytes);
  });

  it('rejects invalid base64url strings', () => {
    const invalidValues = ['', 'abc!', 'a'];

    for (const value of invalidValues) {
      expect(() => fromBase64Url(value)).toThrow();
    }
  });

  it('round-trips a single-board drawing through a share URL', async () => {
    const document = createDocument('Sprite', 8, 8);
    document.layers[0].pixels[0] = 0xff112233;

    const json = fileToJson([document]);
    const result = await encodeShareUrl(json, 'https://baipix.app/app/#old');

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const expectedUrlPrefix = `https://baipix.app/app/${SHARE_HASH_PREFIX}`;
    expect(result.url.startsWith(expectedUrlPrefix)).toBe(true);

    const hash = result.url.slice(result.url.indexOf('#'));
    const payload = extractSharePayload(hash);

    expect(payload).not.toBeNull();

    const decodedJson = await decodeSharePayload(payload!);
    const openedDocuments = fileFromJson(decodedJson);
    const openedDocument = openedDocuments[0];

    expect(openedDocuments).toHaveLength(1);
    expect(openedDocument.name).toBe('Sprite');
    expect(openedDocument.layers[0].pixels[0]).toBe(0xff112233);
  });

  it('round-trips a multi-board file through a share URL', async () => {
    const boardA = createDocument('Idle', 4, 4);
    boardA.board = { file: 'file1', fileName: 'Hero', x: 0, y: 0 };

    const boardB = createDocument('Walk', 4, 4);
    boardB.board = { file: 'file1', fileName: 'Hero', x: 10, y: 0 };

    const json = fileToJson([boardA, boardB]);
    const result = await encodeShareUrl(json, 'https://baipix.app/app/');

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const hash = result.url.slice(result.url.indexOf('#'));
    const payload = extractSharePayload(hash);
    const decodedJson = await decodeSharePayload(payload!);
    const openedDocuments = fileFromJson(decodedJson);

    expect(openedDocuments).toHaveLength(2);
    expect(openedDocuments[0].board?.fileName).toBe('Hero');
    expect(openedDocuments[0].name).toBe('Idle');
    expect(openedDocuments[1].name).toBe('Walk');
  });

  it('returns tooLong when the final URL exceeds the limit', async () => {
    const json = JSON.stringify({ data: 'x'.repeat(200) });
    const maxLength = 40;

    const result = await encodeShareUrl(json, 'https://baipix.app/app/', maxLength);

    expect(result.ok).toBe(false);
    if (result.ok) return;

    expect(result.reason).toBe('tooLong');
    expect(result.length).toBeGreaterThan(maxLength);
    expect(MAX_SHARE_URL_LENGTH).toBeGreaterThan(1000);
  });

  it('rejects payloads that decompress past the maximum byte limit', async () => {
    const json = 'a'.repeat(4096);
    const result = await encodeShareUrl(json, 'https://baipix.app/app/');

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const hash = result.url.slice(result.url.indexOf('#'));
    const payload = extractSharePayload(hash);

    await expect(decodeSharePayload(payload!, 512)).rejects.toThrow(/maximum allowed size/i);
  });

  it('extractSharePayload returns null for unrelated or empty hashes', () => {
    const unrelatedHashes = ['', '#other=123', '#share='];

    for (const hash of unrelatedHashes) {
      expect(extractSharePayload(hash)).toBeNull();
    }
  });
});
