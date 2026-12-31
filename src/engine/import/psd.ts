// Importer for Adobe Photoshop (.psd) files.
// Format specification: https://www.adobe.com/devnet-apps/photoshop/fileformatashtml/
// PSD stores multi-byte values in big-endian byte order; DataView calls use `false` accordingly.

import { pack } from '../color';
import { MAX_SIZE, type PixelDoc } from '../document';

const PSD_SIGNATURE = '8BPS';
const PSD_VERSION = 1;
const HEADER_SIZE = 26;

// Supported color modes (3 = RGB, 1 = Grayscale).
const COLOR_MODE_GRAYSCALE = 1;
const COLOR_MODE_RGB = 3;
const SUPPORTED_DEPTH = 8;

// Maximum pixel area of a single layer (2048 x 2048) before decoding channel buffers.
export const MAX_PSD_LAYER_PIXELS = 4_194_304;

export type PsdWarningCode =
  | 'unsupportedBlendModes'
  | 'deepGroupsFlattened'
  | 'unsupportedLayerTypes'
  | 'layerMasksSkipped'
  | 'clippingSkipped'
  | 'unsupportedCompression'
  | 'nonRasterLayerSkipped';

export interface PsdWarning {
  code: PsdWarningCode;
  values?: Record<string, number | string>;
}

export type PsdImportErrorCode =
  | 'unreadable'
  | 'unsupportedVersion'
  | 'unsupportedColorMode'
  | 'unsupportedDepth'
  | 'unsupportedCompression'
  | 'canvasTooLarge'
  | 'layerTooLarge'
  | 'tooManyFrames';

export class PsdError extends Error {
  readonly code: PsdImportErrorCode;
  readonly values?: Record<string, number | string>;

  constructor(code: PsdImportErrorCode, message: string, values?: Record<string, number | string>) {
    super(message);
    this.name = 'PsdError';
    this.code = code;
    this.values = values;
  }
}

export interface PsdImportResult {
  document: PixelDoc;
  warnings: PsdWarning[];
}

export interface PsdHeader {
  channels: number;
  width: number;
  height: number;
  depth: number;
  colorMode: number;
}

/** Big-endian binary reader with bounds checking for PSD files. */
export class PsdReader {
  private readonly view: DataView;
  readonly bytes: Uint8Array;
  offset = 0;

  constructor(bytes: Uint8Array) {
    this.bytes = bytes;
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }

  get remaining(): number {
    return this.bytes.length - this.offset;
  }

  ensure(count: number): void {
    if (count < 0 || this.offset + count > this.bytes.length) {
      throw new PsdError('unreadable', 'PSD file is truncated or corrupted.');
    }
  }

  seek(position: number): void {
    if (position < 0 || position > this.bytes.length) {
      throw new PsdError('unreadable', 'PSD offset is out of bounds.');
    }

    this.offset = position;
  }

  skip(count: number): void {
    this.ensure(count);
    this.offset += count;
  }

  readU8(): number {
    this.ensure(1);
    return this.view.getUint8(this.offset++);
  }

  readU16(): number {
    this.ensure(2);
    const value = this.view.getUint16(this.offset, false);
    this.offset += 2;
    return value;
  }

  readI16(): number {
    this.ensure(2);
    const value = this.view.getInt16(this.offset, false);
    this.offset += 2;
    return value;
  }

  readU32(): number {
    this.ensure(4);
    const value = this.view.getUint32(this.offset, false);
    this.offset += 4;
    return value;
  }

  readI32(): number {
    this.ensure(4);
    const value = this.view.getInt32(this.offset, false);
    this.offset += 4;
    return value;
  }

  readBytes(count: number): Uint8Array {
    this.ensure(count);
    const slice = this.bytes.subarray(this.offset, this.offset + count);
    this.offset += count;
    return slice;
  }

  readAscii(count: number): string {
    const raw = this.readBytes(count);
    let out = '';

    for (let i = 0; i < raw.length; i++) {
      out += String.fromCharCode(raw[i]);
    }

    return out;
  }

  readPascalString(padTo = 4): string {
    const length = this.readU8();
    const text = this.readAscii(length);
    const total = length + 1;
    const remainder = total % padTo;

    if (remainder !== 0) {
      this.skip(padTo - remainder);
    }

    return text;
  }

  readUtf16BeString(codeUnitCount: number): string {
    if (codeUnitCount <= 0) return '';
    this.ensure(codeUnitCount * 2);

    const units: number[] = [];

    for (let i = 0; i < codeUnitCount; i++) {
      const code = this.readU16();
      if (code === 0) {
        this.skip((codeUnitCount - i - 1) * 2);
        break;
      }

      units.push(code);
    }

    return String.fromCharCode(...units);
  }
}

export function isSupportedColorMode(mode: number): boolean {
  return mode === COLOR_MODE_RGB || mode === COLOR_MODE_GRAYSCALE;
}

/** Reads and validates the 26-byte PSD header before allocating any pixel buffers. */
export function readPsdHeader(reader: PsdReader): PsdHeader {
  if (reader.bytes.length < HEADER_SIZE) {
    throw new PsdError('unreadable', 'File is too small to be a PSD.');
  }

  const signature = reader.readAscii(4);
  if (signature !== PSD_SIGNATURE) {
    throw new PsdError('unreadable', 'Invalid PSD signature.');
  }

  const version = reader.readU16();
  if (version !== PSD_VERSION) {
    throw new PsdError('unsupportedVersion', 'Only PSD version 1 files are supported.', { version });
  }

  // Six reserved bytes must follow the version field.
  reader.skip(6);

  const channels = reader.readU16();
  const height = reader.readU32();
  const width = reader.readU32();
  const depth = reader.readU16();
  const colorMode = reader.readU16();

  if (!isSupportedColorMode(colorMode)) {
    throw new PsdError('unsupportedColorMode', 'Unsupported PSD color mode.', { colorMode });
  }

  if (depth !== SUPPORTED_DEPTH) {
    throw new PsdError('unsupportedDepth', 'Only 8-bit PSD files are supported.', { depth });
  }

  if (width < 1 || height < 1) {
    throw new PsdError('unreadable', 'PSD canvas dimensions are invalid.');
  }

  if (width > MAX_SIZE || height > MAX_SIZE) {
    throw new PsdError('canvasTooLarge', 'PSD canvas exceeds the maximum supported size.', {
      width,
      height,
      max: MAX_SIZE,
    });
  }

  if (channels < 1 || channels > 56) {
    throw new PsdError('unreadable', 'PSD channel count is invalid.');
  }

  return { channels, width, height, depth, colorMode };
}

// Channel compression methods supported by the importer.
const COMPRESSION_RAW = 0;
const COMPRESSION_RLE = 1;

/** Decodes a single scanline (or buffer) compressed with PackBits RLE. */
export function decodePackBits(
  input: Uint8Array,
  start: number,
  length: number,
  out: Uint8Array,
  outOffset: number,
  expectedLength: number,
): void {
  const end = start + length;
  if (start < 0 || end > input.length) {
    throw new PsdError('unreadable', 'PSD RLE scanline exceeds file bounds.');
  }

  let read = start;
  let written = 0;

  while (read < end && written < expectedLength) {
    const header = input[read++];

    if (header < 128) {
      const count = header + 1;
      if (read + count > end || written + count > expectedLength) {
        throw new PsdError('unreadable', 'PSD RLE literal run is out of bounds.');
      }

      out.set(input.subarray(read, read + count), outOffset + written);
      read += count;
      written += count;
      continue;
    }

    if (header > 128) {
      const count = 257 - header;
      if (read >= end || written + count > expectedLength) {
        throw new PsdError('unreadable', 'PSD RLE repeat run is out of bounds.');
      }

      const value = input[read++];
      out.fill(value, outOffset + written, outOffset + written + count);
      written += count;
    }
  }

  if (written !== expectedLength) {
    throw new PsdError('unreadable', 'PSD RLE scanline decoded to an unexpected length.');
  }
}

/** Validates layer dimensions against the single-layer pixel budget before allocating buffers. */
export function assertLayerPixelLimit(width: number, height: number): void {
  if (width * height > MAX_PSD_LAYER_PIXELS) {
    throw new PsdError('layerTooLarge', 'PSD layer exceeds the maximum supported pixel count.', {
      width,
      height,
      max: MAX_PSD_LAYER_PIXELS,
    });
  }
}

/** Decodes one layer channel buffer (2-byte compression header followed by Raw or RLE data). */
export function decodeChannelData(raw: Uint8Array, width: number, height: number): Uint8Array {
  const pixelCount = width * height;
  if (pixelCount === 0) return new Uint8Array(0);
  assertLayerPixelLimit(width, height);

  if (raw.length < 2) {
    throw new PsdError('unreadable', 'PSD channel data is missing compression header.');
  }

  const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  const compression = view.getUint16(0, false);

  if (compression === COMPRESSION_RAW) {
    if (raw.length - 2 < pixelCount) {
      throw new PsdError('unreadable', 'PSD raw channel data is truncated.');
    }

    return raw.slice(2, 2 + pixelCount);
  }

  if (compression === COMPRESSION_RLE) {
    const tableEnd = 2 + height * 2;
    if (raw.length < tableEnd) {
      throw new PsdError('unreadable', 'PSD RLE row length table is truncated.');
    }

    const out = new Uint8Array(pixelCount);
    let dataOffset = tableEnd;

    for (let y = 0; y < height; y++) {
      const rowLength = view.getUint16(2 + y * 2, false);
      decodePackBits(raw, dataOffset, rowLength, out, y * width, width);
      dataOffset += rowLength;
    }

    return out;
  }

  throw new PsdError('unsupportedCompression', 'Unsupported PSD compression method.', { compression });
}

/** Reads the merged composite Image Data section at the end of a PSD file. */
export function decodeCompositeChannels(reader: PsdReader, header: PsdHeader): Uint8Array[] {
  const { channels, width, height } = header;
  const pixelCount = width * height;
  assertLayerPixelLimit(width, height);

  const compression = reader.readU16();

  if (compression === COMPRESSION_RAW) {
    const planes: Uint8Array[] = [];

    for (let c = 0; c < channels; c++) {
      planes.push(reader.readBytes(pixelCount).slice());
    }

    return planes;
  }

  if (compression === COMPRESSION_RLE) {
    const rowCount = channels * height;
    const rowLengths: number[] = [];

    for (let i = 0; i < rowCount; i++) {
      rowLengths.push(reader.readU16());
    }

    const planes: Uint8Array[] = [];
    let rowIndex = 0;

    for (let c = 0; c < channels; c++) {
      const out = new Uint8Array(pixelCount);

      for (let y = 0; y < height; y++) {
        const length = rowLengths[rowIndex++];
        const rowData = reader.readBytes(length);
        decodePackBits(rowData, 0, length, out, y * width, width);
      }

      planes.push(out);
    }

    return planes;
  }

  throw new PsdError('unsupportedCompression', 'Unsupported PSD compression method.', { compression });
}

/** Combines planar 8-bit channels into packed `0xAABBGGRR` pixels. */
export function composePixels(
  width: number,
  height: number,
  colorMode: number,
  channels: Map<number, Uint8Array>,
): Uint32Array {
  const pixelCount = width * height;
  const out = new Uint32Array(pixelCount);
  if (pixelCount === 0) return out;

  const alphaChannel = channels.get(-1);

  if (colorMode === COLOR_MODE_GRAYSCALE) {
    const gray = channels.get(0);
    if (!gray) return out;

    for (let i = 0; i < pixelCount; i++) {
      const g = gray[i];
      const a = alphaChannel ? alphaChannel[i] : 255;
      out[i] = a === 0 ? 0 : pack(g, g, g, a);
    }

    return out;
  }

  const red = channels.get(0);
  const green = channels.get(1);
  const blue = channels.get(2);
  if (!red || !green || !blue) return out;

  for (let i = 0; i < pixelCount; i++) {
    const a = alphaChannel ? alphaChannel[i] : 255;
    out[i] = a === 0 ? 0 : pack(red[i], green[i], blue[i], a);
  }

  return out;
}
