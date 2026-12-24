export const SHARE_HASH_PREFIX = '#share=';
export const EMBED_PARAM = 'embed';
export const EMBED_PARAM_VALUE = '1';
export const EMBED_THEME_PARAM = 'theme';
export const EMBED_BOARD_PARAM = 'board';

/** Conservative URL length cap so shared links survive browsers, messengers, and link parsers. */
export const MAX_SHARE_URL_LENGTH = 32_768;

/** Cap decompressed payload size so a malformed or crafted link cannot exhaust tab memory. */
export const MAX_DECOMPRESSED_BYTES = 16 * 1024 * 1024;

const EMBED_DEFAULT_MAX_SIDE = 480;
const EMBED_MIN_SIDE = 200;
const EMBED_MAX_SIDE = 800;

export type EmbedTheme = 'light' | 'dark';

export interface EmbedOptions {
  theme: EmbedTheme | null;
  boardIndex: number;
}

const COMPRESSION_FORMAT: CompressionFormat = 'deflate-raw';
const BASE64_CHUNK_SIZE = 0x8000;
const BASE64_URL_RE = /^[A-Za-z0-9_-]+$/;
const BASE64_PADDING_LENGTH = 4;
const BASE64_PADDING_CHAR = '=';

export type ShareUrlResult = { ok: true; url: string } | { ok: false; reason: 'tooLong'; length: number };

function toBase64UrlString(base64: string): string {
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Converts binary data into a Base64 URL-safe string.
 */
export function toBase64Url(bytes: Uint8Array): string {
  const parts: string[] = [];

  for (let i = 0; i < bytes.length; i += BASE64_CHUNK_SIZE) {
    const chunk = bytes.subarray(i, i + BASE64_CHUNK_SIZE);
    const binaryChunk = String.fromCharCode(...chunk);

    parts.push(binaryChunk);
  }

  const binary = parts.join('');
  const base64 = btoa(binary);

  return toBase64UrlString(base64);
}

/**
 * Converts a Base64 URL-safe string into binary data.
 */
export function fromBase64Url(encoded: string): Uint8Array {
  const isEmpty = !encoded;
  const hasInvalidCharacters = !BASE64_URL_RE.test(encoded);
  const hasInvalidLength = encoded.length % BASE64_PADDING_LENGTH === 1;

  const isInvalidEncoding = isEmpty || hasInvalidCharacters || hasInvalidLength;

  if (isInvalidEncoding) {
    throw new Error('Invalid share link encoding');
  }

  const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const remainder = base64.length % BASE64_PADDING_LENGTH;
  const paddingLength = (BASE64_PADDING_LENGTH - remainder) % BASE64_PADDING_LENGTH;

  const padded = base64.padEnd(base64.length + paddingLength, BASE64_PADDING_CHAR);
  const binary = atob(padded);

  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  return bytes;
}

/**
 * Reads a stream and combines its chunks into a single Uint8Array.
 */
async function readStreamBytes(stream: ReadableStream<Uint8Array>, maxBytes?: number): Promise<Uint8Array> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];

  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      total += value.byteLength;
      const exceedsMaxBytes = maxBytes !== undefined && total > maxBytes;

      if (exceedsMaxBytes) {
        await reader.cancel();
        throw new Error('Share link payload exceeds maximum allowed size');
      }

      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const result = new Uint8Array(total);
  let offset = 0;

  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return result;
}

/**
 * Compresses text using the configured compression format.
 */
async function compressText(text: string): Promise<Uint8Array> {
  const bytes = new TextEncoder().encode(text);

  const stream = new Blob([bytes as BlobPart])
    .stream()
    .pipeThrough(new CompressionStream(COMPRESSION_FORMAT));

  return readStreamBytes(stream);
}

/**
 * Decompresses binary data into text with a maximum size limit.
 */
async function decompressText(bytes: Uint8Array, maxBytes = MAX_DECOMPRESSED_BYTES): Promise<string> {
  const stream = new Blob([bytes as BlobPart])
    .stream()
    .pipeThrough(new DecompressionStream(COMPRESSION_FORMAT));

  const decompressedBytes = await readStreamBytes(stream, maxBytes);
  const decodedText = new TextDecoder().decode(decompressedBytes);

  return decodedText;
}

/**
 * Removes the hash fragment from a URL.
 */
function removeUrlHash(url: string): string {
  return url.split('#')[0];
}

/**
 * Encodes JSON into a shareable URL.
 */
export async function encodeShareUrl(
  json: string,
  baseUrl: string,
  maxLength = MAX_SHARE_URL_LENGTH,
): Promise<ShareUrlResult> {
  const compressed = await compressText(json);
  const encoded = toBase64Url(compressed);
  const cleanBase = removeUrlHash(baseUrl);

  const url = `${cleanBase}${SHARE_HASH_PREFIX}${encoded}`;

  if (url.length > maxLength) {
    return {
      ok: false,
      reason: 'tooLong',
      length: url.length,
    };
  }

  return { ok: true, url };
}

/**
 * Extracts the share payload from a URL hash.
 */
export function extractSharePayload(hash: string): string | null {
  if (!hash.startsWith(SHARE_HASH_PREFIX)) {
    return null;
  }

  const payload = hash.slice(SHARE_HASH_PREFIX.length);

  if (!payload) {
    return null;
  }

  return payload;
}

/**
 * Decodes a share payload into its original text.
 */
export async function decodeSharePayload(
  payload: string,
  maxBytes = MAX_DECOMPRESSED_BYTES,
): Promise<string> {
  const bytes = fromBase64Url(payload);
  return decompressText(bytes, maxBytes);
}

/**
 * Returns whether the query string requests the read-only embed viewer.
 */
export function isEmbedMode(search: string): boolean {
  const params = new URLSearchParams(search);

  if (!params.has(EMBED_PARAM)) {
    return false;
  }

  const embedMode = params.get(EMBED_PARAM);
  const isEmbedModeEnabled = embedMode !== '0' && embedMode !== 'false';

  return isEmbedModeEnabled;
}

/**
 * Parses optional display settings for the embed viewer from the query string.
 */
export function parseEmbedOptions(search: string): EmbedOptions {
  const params = new URLSearchParams(search);

  const rawTheme = params.get(EMBED_THEME_PARAM);
  const theme: EmbedTheme | null = rawTheme === 'light' || rawTheme === 'dark' ? rawTheme : null;

  const rawBoardIndex = params.get(EMBED_BOARD_PARAM);
  const parsedBoardIndex = rawBoardIndex === null ? NaN : Number.parseInt(rawBoardIndex, 10);

  const isValidBoardIndex = Number.isInteger(parsedBoardIndex) && parsedBoardIndex >= 0;
  const boardIndex = isValidBoardIndex ? parsedBoardIndex : 0;

  return { theme, boardIndex };
}

/**
 * Adds the embed query parameter to a base URL and strips any hash fragment.
 */
export function buildEmbedBaseUrl(baseUrl: string): string {
  const url = new URL(removeUrlHash(baseUrl));
  url.searchParams.set(EMBED_PARAM, EMBED_PARAM_VALUE);

  return url.toString();
}

/**
 * Encodes JSON into a read-only embed URL, checking the final URL length against the limit.
 */
export async function encodeEmbedUrl(
  json: string,
  baseUrl: string,
  maxLength = MAX_SHARE_URL_LENGTH,
): Promise<ShareUrlResult> {
  return encodeShareUrl(json, buildEmbedBaseUrl(baseUrl), maxLength);
}

/**
 * Builds the editor URL for the "Open in Baipix" link, dropping embed-only parameters while keeping #share=.
 */
export function buildOpenInBaipixUrl(href: string): string {
  const url = new URL(href);
  url.searchParams.delete(EMBED_PARAM);
  url.searchParams.delete(EMBED_THEME_PARAM);
  url.searchParams.delete(EMBED_BOARD_PARAM);

  return url.toString();
}

function clampSide(value: number): number {
  return Math.round(Math.min(EMBED_MAX_SIDE, Math.max(EMBED_MIN_SIDE, value)));
}

/**
 * Computes responsive default iframe dimensions that keep the drawing's aspect ratio.
 */
export function computeEmbedFrameSize(width: number, height: number): { width: number; height: number } {
  const safeWidth = width > 0 ? width : 1;
  const safeHeight = height > 0 ? height : 1;

  const maxDimension = Math.max(safeWidth, safeHeight);
  const scaleFactor = EMBED_DEFAULT_MAX_SIDE / maxDimension;

  const frameWidth = clampSide(safeWidth * scaleFactor);
  const frameHeight = clampSide(safeHeight * scaleFactor);

  return {
    width: frameWidth,
    height: frameHeight,
  };
}

function escapeHtmlAttribute(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * Generates an iframe HTML snippet for embedding a Baipix share link in a website.
 */
export function buildEmbedCode(embedUrl: string, width: number, height: number, title = 'Baipix'): string {
  const frameSize = computeEmbedFrameSize(width, height);
  const escapedEmbedUrl = escapeHtmlAttribute(embedUrl);
  const escapedTitle = escapeHtmlAttribute(title);

  return `<iframe src="${escapedEmbedUrl}" title="${escapedTitle}" width="${frameSize.width}" height="${frameSize.height}" style="border:0" loading="lazy"></iframe>`;
}
