// Importer for Adobe Photoshop (.psd) files.
// Format specification: https://www.adobe.com/devnet-apps/photoshop/fileformatashtml/
// PSD stores multi-byte values in big-endian byte order; DataView calls use `false` accordingly.

import { pack } from '../color';
import type { BlendMode } from '../composite';
import { createDocument, MAX_SIZE, newId, type Layer, type LayerGroup, type PixelDoc } from '../document';
import { clampDuration, createFrame, DEFAULT_DURATION, MAX_FRAMES, normalizeFrames } from '../frames';
import { MAX_GROUP_DEPTH } from '../groups';
import { reframe } from '../outside';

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

    const value = this.view.getUint8(this.offset);
    this.offset += 1;

    return value;
  }

  readU16(): number {
    this.ensure(2);
    const value = this.view.getUint16(this.offset, false); // big-endian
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
  output: Uint8Array,
  outputOffset: number,
  expectedLength: number,
): void {
  const end = start + length;

  if (start < 0 || end > input.length) {
    throw new PsdError('unreadable', 'PSD RLE scanline exceeds file bounds.');
  }

  let readPosition = start;
  let writtenLength = 0;

  while (readPosition < end && writtenLength < expectedLength) {
    const header = input[readPosition++];

    // Literal run (0..127): copy the next `header + 1` bytes
    if (header < 128) {
      const runLength = header + 1;

      if (readPosition + runLength > end || writtenLength + runLength > expectedLength) {
        throw new PsdError('unreadable', 'PSD RLE literal run is out of bounds.');
      }

      const literal = input.subarray(readPosition, readPosition + runLength);
      output.set(literal, outputOffset + writtenLength);

      readPosition += runLength;
      writtenLength += runLength;
      continue;
    }

    // Repeat run (129..255): repeat the next byte `257 - header` times
    if (header > 128) {
      const runLength = 257 - header;

      if (readPosition >= end || writtenLength + runLength > expectedLength) {
        throw new PsdError('unreadable', 'PSD RLE repeat run is out of bounds.');
      }

      const value = input[readPosition++];
      const fillStart = outputOffset + writtenLength;
      output.fill(value, fillStart, fillStart + runLength);

      writtenLength += runLength;
    }

    // A header of 128 does nothing
  }

  if (writtenLength !== expectedLength) {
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

  // Uncompressed: the channel planes follow one another
  if (compression === COMPRESSION_RAW) {
    const planes: Uint8Array[] = [];

    for (let channel = 0; channel < channels; channel++) {
      planes.push(reader.readBytes(pixelCount).slice());
    }

    return planes;
  }

  if (compression === COMPRESSION_RLE) {
    // The lengths of all rows of all channels come before the pixel data
    const rowCount = channels * height;
    const rowLengths: number[] = [];

    for (let row = 0; row < rowCount; row++) {
      rowLengths.push(reader.readU16());
    }

    const planes: Uint8Array[] = [];
    let rowIndex = 0;

    for (let channel = 0; channel < channels; channel++) {
      const plane = new Uint8Array(pixelCount);

      for (let y = 0; y < height; y++) {
        const rowLength = rowLengths[rowIndex++];
        const rowData = reader.readBytes(rowLength);

        decodePackBits(rowData, 0, rowLength, plane, y * width, width);
      }

      planes.push(plane);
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
  const pixels = new Uint32Array(pixelCount);

  if (pixelCount === 0) return pixels;

  // Channel -1 is transparency; without it, pixels are opaque
  const alphaChannel = channels.get(-1);

  if (colorMode === COLOR_MODE_GRAYSCALE) {
    const grayChannel = channels.get(0);
    if (!grayChannel) return pixels;

    for (let i = 0; i < pixelCount; i++) {
      const gray = grayChannel[i];
      const alpha = alphaChannel ? alphaChannel[i] : 255;

      // Fully transparent pixels are stored as 0
      pixels[i] = alpha === 0 ? 0 : pack(gray, gray, gray, alpha);
    }

    return pixels;
  }

  // RGB
  const red = channels.get(0);
  const green = channels.get(1);
  const blue = channels.get(2);
  if (!red || !green || !blue) return pixels;

  for (let i = 0; i < pixelCount; i++) {
    const alpha = alphaChannel ? alphaChannel[i] : 255;
    pixels[i] = alpha === 0 ? 0 : pack(red[i], green[i], blue[i], alpha);
  }

  return pixels;
}

// PSD layer record & additional layer info constants.
const BLEND_SIGNATURE = '8BIM';
const INFO_SIGNATURE_ALT = '8B64';
const FLAG_HIDDEN = 0x02;
const DIVIDER_OPEN_FOLDER = 1;
const DIVIDER_CLOSED_FOLDER = 2;
const DIVIDER_BOUNDING = 3;

const BLEND_MODE_MAP: Record<string, BlendMode> = {
  norm: 'normal',
  dark: 'darken',
  'mul ': 'multiply',
  idiv: 'color-burn',
  lite: 'lighten',
  scrn: 'screen',
  'div ': 'color-dodge',
  over: 'overlay',
  sLit: 'soft-light',
  hLit: 'hard-light',
  diff: 'difference',
  smud: 'exclusion',
};

const NON_RASTER_KEYS = new Set([
  'TySh',
  'SoLd',
  'SoLE',
  'vmsk',
  'vsms',
  'curv',
  'levl',
  'hue2',
  'brit',
  'nvrt',
  'thrs',
  'post',
  'blnc',
  'selc',
  'mixr',
  'grdm',
  'patt',
  'phfl',
  'expA',
  'vibA',
  'blwh',
  'clrL',
]);

// 64-bit length keys inside Additional Layer Information blocks (per Adobe PSD spec).
const LONG_INFO_KEYS = new Set([
  'LMsk',
  'Lr16',
  'Lr32',
  'Layr',
  'Mt16',
  'Mt32',
  'Mtrn',
  'Alph',
  'FMsk',
  'lnk2',
  'FEid',
  'FXid',
  'PxSD',
]);

const FRAME_GROUP_PATTERN = /^Frame\s+(\d+)(?:\s*\(\s*(\d+)\s*ms\s*\))?$/i;

interface RawLayerChannel {
  id: number;
  length: number;
}

interface ParsedLayerRecord {
  name: string;
  left: number;
  top: number;
  width: number;
  height: number;
  visible: boolean;
  locked: boolean;
  opacity: number;
  blendKey: string;
  blendMode: BlendMode;
  passThrough: boolean;
  dividerType: number;
  channels: RawLayerChannel[];
  channelData: Uint8Array[];
  isNonRaster: boolean;
  hasMask: boolean;
  hasClipping: boolean;
}

interface TreeNode {
  kind: 'layer' | 'group';
  record: ParsedLayerRecord;
  children?: TreeNode[];
}

interface FlattenedLayer {
  name: string;
  visible: boolean;
  locked: boolean;
  opacity: number;
  blendMode?: BlendMode;
  group?: string;
  pixels: Uint32Array;
  outside?: Layer['outside'];
}

function addWarning(warnings: Map<PsdWarningCode, PsdWarning>, code: PsdWarningCode): void {
  if (!warnings.has(code)) {
    warnings.set(code, { code });
  }
}

/** Reads a block length: 8 bytes for long keys, 4 bytes otherwise. */
function readBlockLength(reader: PsdReader, signature: string, key: string): number {
  const isLong = signature === INFO_SIGNATURE_ALT && LONG_INFO_KEYS.has(key);
  if (!isLong) return reader.readU32();

  const high = reader.readU32();
  const low = reader.readU32();

  return high * 0x100000000 + low;
}

/** Applies one info block to the layer record. */
function applyLayerInfoBlock(
  reader: PsdReader,
  key: string,
  dataLength: number,
  record: ParsedLayerRecord,
  warnings: Map<PsdWarningCode, PsdWarning>,
): void {
  // Unicode layer name
  if (key === 'luni' && dataLength >= 4) {
    const codeUnits = reader.readU32();
    const maxUnits = Math.floor((dataLength - 4) / 2);
    const safeUnits = Math.min(codeUnits, maxUnits);
    const unicodeName = reader.readUtf16BeString(safeUnits).trim();

    if (unicodeName) record.name = unicodeName.slice(0, 120);
    return;
  }

  // Group divider
  if ((key === 'lsct' || key === 'lsdk') && dataLength >= 4) {
    record.dividerType = reader.readU32();
    return;
  }

  // Lock flags
  if (key === 'lspf' && dataLength >= 4) {
    record.locked = reader.readU32() !== 0;
    return;
  }

  if (NON_RASTER_KEYS.has(key)) {
    record.isNonRaster = true;
    addWarning(warnings, 'unsupportedLayerTypes');
  }
}

function readAdditionalLayerInfo(
  reader: PsdReader,
  end: number,
  record: ParsedLayerRecord,
  warnings: Map<PsdWarningCode, PsdWarning>,
): void {
  while (reader.offset + 8 <= end) {
    const signature = reader.readAscii(4);

    if (signature !== BLEND_SIGNATURE && signature !== INFO_SIGNATURE_ALT) {
      reader.seek(end);
      return;
    }

    const key = reader.readAscii(4);
    const dataLength = readBlockLength(reader, signature, key);
    const dataEnd = reader.offset + dataLength;

    if (dataEnd > end) {
      reader.seek(end);
      return;
    }

    applyLayerInfoBlock(reader, key, dataLength, record, warnings);

    // Blocks are padded to an even byte boundary when odd-length.
    const paddedEnd = dataEnd % 2 === 1 && dataEnd < end ? dataEnd + 1 : dataEnd;
    reader.seek(paddedEnd);
  }
}

function readLayerRecord(reader: PsdReader, warnings: Map<PsdWarningCode, PsdWarning>): ParsedLayerRecord {
  const top = reader.readI32();
  const left = reader.readI32();
  const bottom = reader.readI32();
  const right = reader.readI32();
  const width = Math.max(0, right - left);
  const height = Math.max(0, bottom - top);

  const channelCount = reader.readU16();
  const channels: RawLayerChannel[] = [];

  for (let c = 0; c < channelCount; c++) {
    const id = reader.readI16();
    const length = reader.readU32();
    channels.push({ id, length });
  }

  const signature = reader.readAscii(4);
  if (signature !== BLEND_SIGNATURE) {
    throw new PsdError('unreadable', 'Invalid PSD layer blend signature.');
  }

  const blendKey = reader.readAscii(4);
  const opacity = reader.readU8() / 255;
  const clipping = reader.readU8();
  const flags = reader.readU8();
  reader.skip(1); // filler byte

  const extraLength = reader.readU32();
  const extraEnd = reader.offset + extraLength;
  reader.ensure(extraLength);

  const maskLength = reader.readU32();
  const hasMask = maskLength > 0;
  if (hasMask) {
    reader.skip(maskLength);
    addWarning(warnings, 'layerMasksSkipped');
  }

  const rangesLength = reader.readU32();
  reader.skip(rangesLength);

  const pascalName = reader.readPascalString(4).trim();
  const passThrough = blendKey === 'pass';
  const mappedBlend = BLEND_MODE_MAP[blendKey];
  if (!passThrough && !mappedBlend) {
    addWarning(warnings, 'unsupportedBlendModes');
  }

  if (clipping !== 0) {
    addWarning(warnings, 'clippingSkipped');
  }

  const record: ParsedLayerRecord = {
    name: pascalName.slice(0, 120) || 'Layer',
    left,
    top,
    width,
    height,
    visible: (flags & FLAG_HIDDEN) === 0,
    locked: false,
    opacity,
    blendKey,
    blendMode: mappedBlend ?? 'normal',
    passThrough,
    dividerType: 0,
    channels,
    channelData: [],
    isNonRaster: false,
    hasMask,
    hasClipping: clipping !== 0,
  };

  readAdditionalLayerInfo(reader, extraEnd, record, warnings);
  reader.seek(extraEnd);

  return record;
}

/** Builds a bottom-to-top tree of groups and layers from PSD layer records. */
function buildLayerTree(records: ParsedLayerRecord[]): TreeNode[] {
  const root: TreeNode[] = [];
  const stack: TreeNode[] = [];

  const pushNode = (node: TreeNode) => {
    const parent = stack[stack.length - 1];
    if (parent?.children) parent.children.push(node);
    else root.push(node);
  };

  // PSD stores records bottom-to-top, so walking in reverse lets folder headers open groups.
  for (let i = records.length - 1; i >= 0; i--) {
    const record = records[i];

    if (record.dividerType === DIVIDER_OPEN_FOLDER || record.dividerType === DIVIDER_CLOSED_FOLDER) {
      const groupNode: TreeNode = { kind: 'group', record, children: [] };
      pushNode(groupNode);
      stack.push(groupNode);
      continue;
    }

    if (record.dividerType === DIVIDER_BOUNDING) {
      if (stack.length > 0) stack.pop();
      continue;
    }

    pushNode({ kind: 'layer', record });
  }

  // Restore bottom-to-top order at every level of the tree.
  const reverseChildren = (nodes: TreeNode[]) => {
    nodes.reverse();
    for (const node of nodes) {
      if (node.children) reverseChildren(node.children);
    }
  };
  reverseChildren(root);

  return root;
}

function decodeLayerPixels(
  record: ParsedLayerRecord,
  header: PsdHeader,
  warnings: Map<PsdWarningCode, PsdWarning>,
): { pixels: Uint32Array; outside?: Layer['outside'] } | null {
  const { width, height, left, top } = record;
  if (width === 0 || height === 0) {
    if (record.isNonRaster) {
      addWarning(warnings, 'nonRasterLayerSkipped');
      return null;
    }

    return { pixels: new Uint32Array(header.width * header.height) };
  }

  assertLayerPixelLimit(width, height);

  const decoded = new Map<number, Uint8Array>();

  for (let i = 0; i < record.channels.length; i++) {
    const channel = record.channels[i];
    // Skip user/vector masks (id < -1) and extra spot channels beyond RGB/Gray.
    if (channel.id < -1 || channel.id > 2) continue;

    try {
      decoded.set(channel.id, decodeChannelData(record.channelData[i], width, height));
    } catch (error) {
      if (error instanceof PsdError && error.code === 'unsupportedCompression') {
        addWarning(warnings, 'unsupportedCompression');
        return null;
      }

      throw error;
    }
  }

  const rawPixels = composePixels(width, height, header.colorMode, decoded);
  const reframed = reframe(rawPixels, width, height, undefined, left, top, header.width, header.height);

  return { pixels: reframed.pixels, outside: reframed.outside };
}

function flattenTree(
  nodes: TreeNode[],
  header: PsdHeader,
  warnings: Map<PsdWarningCode, PsdWarning>,
  depth = 0,
  parentGroupId?: string,
  inherited = { visible: true, locked: false, opacity: 1 },
): { layers: FlattenedLayer[]; groups: LayerGroup[] } {
  const layers: FlattenedLayer[] = [];
  const groups: LayerGroup[] = [];

  for (const node of nodes) {
    const { record } = node;

    // Regular layer
    if (node.kind !== 'group') {
      const decoded = decodeLayerPixels(record, header, warnings);
      if (!decoded) continue;

      layers.push({
        name: record.name,
        visible: inherited.visible && record.visible,
        locked: inherited.locked || record.locked,
        opacity: inherited.opacity * record.opacity,
        ...(record.blendMode !== 'normal' && { blendMode: record.blendMode }),
        ...(parentGroupId && { group: parentGroupId }),
        pixels: decoded.pixels,
        ...(decoded.outside && { outside: decoded.outside }),
      });
      continue;
    }

    const childNodes = node.children ?? [];
    const nextDepth = depth + 1;

    // Too deep: drop the group and pass its settings on to the children
    if (nextDepth > MAX_GROUP_DEPTH) {
      addWarning(warnings, 'deepGroupsFlattened');

      const combined = {
        visible: inherited.visible && record.visible,
        locked: inherited.locked || record.locked,
        opacity: inherited.opacity * record.opacity,
      };
      const flattened = flattenTree(childNodes, header, warnings, depth, parentGroupId, combined);

      layers.push(...flattened.layers);
      groups.push(...flattened.groups);
      continue;
    }

    // Regular group
    const groupId = newId('group');
    const group: LayerGroup = {
      id: groupId,
      name: record.name || 'Group',
      visible: record.visible,
      locked: record.locked,
      opacity: record.opacity,
      // In Baipix, missing blendMode on a group means pass-through.
      ...(!record.passThrough && record.blendMode !== 'normal' && { blendMode: record.blendMode }),
      ...(record.dividerType === DIVIDER_CLOSED_FOLDER && { collapsed: true }),
      ...(parentGroupId && { parent: parentGroupId }),
    };

    // Children start with default settings: the group keeps its own
    const defaults = { visible: true, locked: false, opacity: 1 };
    const children = flattenTree(childNodes, header, warnings, nextDepth, groupId, defaults);

    // Skip empty groups
    if (!children.layers.length) continue;

    groups.push(group, ...children.groups);
    layers.push(...children.layers);
  }

  return { layers, groups };
}

interface ParsedFrameGroup {
  number: number;
  duration: number;
  visible: boolean;
  children: TreeNode[];
}

function tryParseFrameGroups(tree: TreeNode[]): ParsedFrameGroup[] | null {
  if (tree.length < 2) return null;

  const frames: ParsedFrameGroup[] = [];

  for (const node of tree) {
    if (node.kind !== 'group') return null;

    const match = FRAME_GROUP_PATTERN.exec(node.record.name.trim());
    if (!match) return null;

    const number = Number(match[1]);
    const rawDuration = match[2] ? Number(match[2]) : DEFAULT_DURATION;

    frames.push({
      number,
      duration: clampDuration(rawDuration),
      visible: node.record.visible,
      children: node.children ?? [],
    });
  }

  frames.sort((a, b) => a.number - b.number);
  return frames;
}

function buildAnimatedDocument(
  frameGroups: ParsedFrameGroup[],
  header: PsdHeader,
  warnings: Map<PsdWarningCode, PsdWarning>,
): PixelDoc {
  if (frameGroups.length > MAX_FRAMES) {
    throw new PsdError('tooManyFrames', 'PSD file contains too many frame groups.', {
      count: frameGroups.length,
      max: MAX_FRAMES,
    });
  }

  const doc = createDocument('Untitled', header.width, header.height);
  const pixelCount = header.width * header.height;

  // Flatten each frame's subtree independently, then align layers by name.
  const perFrame = frameGroups.map((frame) => flattenTree(frame.children, header, warnings));
  const layerOrder: string[] = [];
  const layerMeta = new Map<string, FlattenedLayer>();

  for (const frame of perFrame) {
    for (const layer of frame.layers) {
      if (!layerMeta.has(layer.name)) {
        layerOrder.push(layer.name);
        layerMeta.set(layer.name, layer);
      }
    }
  }

  if (layerOrder.length === 0) {
    return doc;
  }

  const visibleIndex = frameGroups.findIndex((f) => f.visible);
  const activeFrame = visibleIndex >= 0 ? visibleIndex : 0;

  doc.layers = layerOrder.map((name) => {
    const meta = layerMeta.get(name)!;
    const cels = frameGroups.map((_, frameIndex) => {
      const match = perFrame[frameIndex].layers.find((l) => l.name === name);
      if (frameIndex === activeFrame) return null;

      return {
        pixels: match ? match.pixels : new Uint32Array(pixelCount),
        ...(match?.outside && { outside: match.outside }),
      };
    });

    const activeLayer = perFrame[activeFrame].layers.find((l) => l.name === name);

    return {
      id: newId('layer'),
      name,
      visible: meta.visible,
      locked: meta.locked,
      opacity: meta.opacity,
      ...(meta.blendMode && { blendMode: meta.blendMode }),
      pixels: activeLayer ? activeLayer.pixels : new Uint32Array(pixelCount),
      ...(activeLayer?.outside && { outside: activeLayer.outside }),
      cels,
    };
  });

  doc.activeLayer = doc.layers.length - 1;
  doc.layerCounter = doc.layers.length;
  doc.frames = frameGroups.map((f) => createFrame(f.duration));
  doc.activeFrame = activeFrame;
  normalizeFrames(doc);

  return doc;
}

function buildFlatFallbackDocument(reader: PsdReader, header: PsdHeader): PixelDoc {
  const doc = createDocument('Untitled', header.width, header.height);
  const planes = decodeCompositeChannels(reader, header);
  const map = new Map<number, Uint8Array>();

  if (header.colorMode === COLOR_MODE_GRAYSCALE) {
    if (planes[0]) map.set(0, planes[0]);
    if (planes[1]) map.set(-1, planes[1]);
  } else {
    if (planes[0]) map.set(0, planes[0]);
    if (planes[1]) map.set(1, planes[1]);
    if (planes[2]) map.set(2, planes[2]);
    if (planes[3]) map.set(-1, planes[3]);
  }

  doc.layers[0].pixels = composePixels(header.width, header.height, header.colorMode, map);
  return doc;
}

/** Parses an Adobe Photoshop (`.psd`) file into a Baipix `PixelDoc` with warnings. */
export function fromPsd(bytes: Uint8Array): PsdImportResult {
  const reader = new PsdReader(bytes);
  const header = readPsdHeader(reader);
  const warnings = new Map<PsdWarningCode, PsdWarning>();

  // Skip Color Mode Data and Image Resources sections.
  const colorModeDataLength = reader.readU32();
  reader.skip(colorModeDataLength);

  const imageResourcesLength = reader.readU32();
  reader.skip(imageResourcesLength);

  // Layer and Mask Information section.
  const layerMaskLength = reader.readU32();
  const layerMaskEnd = reader.offset + layerMaskLength;
  reader.ensure(layerMaskLength);

  // Without layers, use the flat composite image that follows this section
  const flatFallback = (): PsdImportResult => {
    reader.seek(layerMaskEnd);

    return { document: buildFlatFallbackDocument(reader, header), warnings: [] };
  };

  if (layerMaskLength === 0) return flatFallback();

  const layerInfoLength = reader.readU32();
  if (layerInfoLength === 0) return flatFallback();

  const layerInfoEnd = reader.offset + layerInfoLength;
  const layerCount = Math.abs(reader.readI16());
  if (layerCount === 0) return flatFallback();

  // All layer records come first, then the channel data of each layer
  const records: ParsedLayerRecord[] = [];

  for (let i = 0; i < layerCount; i++) {
    records.push(readLayerRecord(reader, warnings));
  }

  for (const record of records) {
    for (const channel of record.channels) {
      record.channelData.push(reader.readBytes(channel.length));
    }
  }

  reader.seek(layerInfoEnd);
  reader.seek(layerMaskEnd);

  // Animation
  const tree = buildLayerTree(records);
  const frameGroups = tryParseFrameGroups(tree);

  if (frameGroups) {
    const document = buildAnimatedDocument(frameGroups, header, warnings);

    return { document, warnings: [...warnings.values()] };
  }

  // Static document
  const { layers, groups } = flattenTree(tree, header, warnings);
  const doc = createDocument('Untitled', header.width, header.height);

  // With no usable layers, the new empty document is returned as is
  if (layers.length > 0) {
    doc.layers = layers.map((layer) => ({
      id: newId('layer'),
      name: layer.name,
      visible: layer.visible,
      locked: layer.locked,
      opacity: layer.opacity,
      ...(layer.blendMode && { blendMode: layer.blendMode }),
      ...(layer.group && { group: layer.group }),
      pixels: layer.pixels,
      ...(layer.outside && { outside: layer.outside }),
    }));

    if (groups.length > 0) doc.groups = groups;

    doc.activeLayer = doc.layers.length - 1;
    doc.layerCounter = doc.layers.length;
  }

  return { document: doc, warnings: [...warnings.values()] };
}
