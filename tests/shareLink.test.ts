import { describe, expect, it } from 'vitest';

import { createDocument } from '../src/engine/document';
import { fileFromJson, fileToJson } from '../src/storage/fileFormat';
import {
  EMBED_PARAM,
  MAX_SHARE_URL_LENGTH,
  SHARE_HASH_PREFIX,
  buildEmbedBaseUrl,
  buildEmbedCode,
  buildOpenInBaipixUrl,
  computeEmbedFrameSize,
  decodeSharePayload,
  encodeEmbedUrl,
  encodeShareUrl,
  extractSharePayload,
  fromBase64Url,
  isEmbedMode,
  parseEmbedOptions,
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

  it('detects embed mode from the query string', () => {
    expect(isEmbedMode('?embed=1')).toBe(true);
    expect(isEmbedMode('?embed')).toBe(true);
    expect(isEmbedMode('?foo=bar&embed=true')).toBe(true);
    expect(isEmbedMode('')).toBe(false);
    expect(isEmbedMode('?embed=0')).toBe(false);
    expect(isEmbedMode('?embed=false')).toBe(false);
    expect(isEmbedMode('?open=/gallery/sunset.baipix')).toBe(false);
  });

  it('parses optional embed theme and board index', () => {
    expect(parseEmbedOptions('?embed=1')).toEqual({ theme: null, boardIndex: 0 });
    expect(parseEmbedOptions('?embed=1&theme=dark&board=2')).toEqual({ theme: 'dark', boardIndex: 2 });
    expect(parseEmbedOptions('?embed=1&theme=light&board=-1')).toEqual({ theme: 'light', boardIndex: 0 });
    expect(parseEmbedOptions('?embed=1&theme=sepia&board=abc')).toEqual({ theme: null, boardIndex: 0 });
  });

  it('builds and encodes embed URLs with the embed query parameter', async () => {
    expect(buildEmbedBaseUrl('https://baipix.app/app/#old')).toBe(`https://baipix.app/app/?${EMBED_PARAM}=1`);

    const doc = createDocument('Embed Sprite', 8, 8);
    const result = await encodeEmbedUrl(fileToJson([doc]), 'https://baipix.app/app/');

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const url = new URL(result.url);
    expect(url.searchParams.get(EMBED_PARAM)).toBe('1');
    expect(url.hash.startsWith(SHARE_HASH_PREFIX)).toBe(true);
  });

  it('builds the Open in Baipix URL without embed-only parameters', () => {
    const embedUrl = 'https://baipix.app/app/?embed=1&theme=dark&board=1&keep=yes#share=abc123';

    expect(buildOpenInBaipixUrl(embedUrl)).toBe('https://baipix.app/app/?keep=yes#share=abc123');
  });

  it('computes bounded iframe sizes and escapes embed code attributes', () => {
    expect(computeEmbedFrameSize(32, 32)).toEqual({ width: 480, height: 480 });
    expect(computeEmbedFrameSize(64, 16)).toEqual({ width: 480, height: 120 });
    expect(computeEmbedFrameSize(16, 64)).toEqual({ width: 120, height: 480 });

    const snippet = buildEmbedCode(
      'https://baipix.app/app/?embed=1&a=1&b=2#share=xyz',
      32,
      32,
      'Hero "Idle" <v1>',
    );

    expect(snippet).toBe(
      '<iframe src="https://baipix.app/app/?embed=1&amp;a=1&amp;b=2#share=xyz" title="Hero &quot;Idle&quot; &lt;v1&gt;" width="480" height="480" style="border:0" loading="lazy"></iframe>',
    );
  });

  it('counts the embed query parameter against the URL length limit', async () => {
    const json = JSON.stringify({ data: 'x'.repeat(50) });
    const base = 'https://baipix.app/app/';
    const shareResult = await encodeShareUrl(json, base, 10_000);

    expect(shareResult.ok).toBe(true);
    if (!shareResult.ok) return;

    // Limit matches the plain share URL, so adding ?embed=1 must overflow.
    const embedResult = await encodeEmbedUrl(json, base, shareResult.url.length);

    expect(embedResult.ok).toBe(false);
    if (embedResult.ok) return;

    expect(embedResult.reason).toBe('tooLong');
    expect(embedResult.length).toBeGreaterThan(shareResult.url.length);
  });
});
