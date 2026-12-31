import { describe, expect, it } from 'vitest';
import { pack } from '../src/engine/color';
import { celOf, frameCount } from '../src/engine/frames';
import { fromPsd, MAX_PSD_LAYER_PIXELS, PsdError } from '../src/engine/import/psd';

/** Minimal big-endian binary writer for constructing synthetic PSD test buffers. */
class ByteWriter {
  private bytes: number[] = [];

  u8(v: number): this {
    this.bytes.push(v & 0xff);
    return this;
  }

  u16(v: number): this {
    this.bytes.push((v >>> 8) & 0xff, v & 0xff);
    return this;
  }

  i16(v: number): this {
    return this.u16(v < 0 ? v + 0x10000 : v);
  }

  u32(v: number): this {
    this.bytes.push((v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff);
    return this;
  }

  i32(v: number): this {
    return this.u32(v >>> 0);
  }

  ascii(text: string): this {
    for (let i = 0; i < text.length; i++) this.bytes.push(text.charCodeAt(i));
    return this;
  }

  raw(data: Uint8Array | number[]): this {
    for (let i = 0; i < data.length; i++) this.bytes.push(data[i] & 0xff);
    return this;
  }

  pascalString(text: string, padTo = 4): this {
    this.u8(text.length);
    this.ascii(text);
    const total = text.length + 1;
    const rem = total % padTo;
    if (rem !== 0) for (let i = 0; i < padTo - rem; i++) this.u8(0);
    return this;
  }

  toUint8Array(): Uint8Array {
    return new Uint8Array(this.bytes);
  }
}

/** Encodes a single scanline as PackBits RLE (literal runs only, simple and deterministic). */
function encodePackBitsRow(row: Uint8Array): number[] {
  const out: number[] = [];
  let i = 0;
  while (i < row.length) {
    const chunk = Math.min(128, row.length - i);
    out.push(chunk - 1);
    for (let j = 0; j < chunk; j++) out.push(row[i + j]);
    i += chunk;
  }
  return out;
}

function encodeChannelRaw(plane: Uint8Array): Uint8Array {
  const w = new ByteWriter();
  w.u16(0).raw(plane);
  return w.toUint8Array();
}

function encodeChannelRle(plane: Uint8Array, width: number, height: number): Uint8Array {
  const rows: number[][] = [];
  for (let y = 0; y < height; y++) {
    rows.push(encodePackBitsRow(plane.subarray(y * width, (y + 1) * width)));
  }
  const w = new ByteWriter();
  w.u16(1);
  for (const r of rows) w.u16(r.length);
  for (const r of rows) w.raw(r);
  return w.toUint8Array();
}

interface TestLayerSpec {
  name: string;
  unicodeName?: string;
  left?: number;
  top?: number;
  width?: number;
  height?: number;
  opacity?: number;
  hidden?: boolean;
  locked?: boolean;
  blendKey?: string;
  clipping?: number;
  maskLength?: number;
  dividerType?: 0 | 1 | 2 | 3;
  extraInfoKey?: string;
  rgba?: Uint8Array;
  rle?: boolean;
}

function buildHeader(
  width: number,
  height: number,
  options: { version?: number; colorMode?: number; depth?: number; channels?: number; sig?: string } = {},
): ByteWriter {
  const w = new ByteWriter();
  w.ascii(options.sig ?? '8BPS')
    .u16(options.version ?? 1)
    .raw([0, 0, 0, 0, 0, 0])
    .u16(options.channels ?? 4)
    .u32(height)
    .u32(width)
    .u16(options.depth ?? 8)
    .u16(options.colorMode ?? 3);
  return w;
}

function buildInfoBlock(key: string, data: Uint8Array): Uint8Array {
  const w = new ByteWriter();
  w.ascii('8BIM').ascii(key).u32(data.length).raw(data);
  if (data.length % 2 === 1) w.u8(0);
  return w.toUint8Array();
}

function buildUnicodeNameBlock(name: string): Uint8Array {
  const w = new ByteWriter();
  w.u32(name.length);
  for (let i = 0; i < name.length; i++) w.u16(name.charCodeAt(i));
  return buildInfoBlock('luni', w.toUint8Array());
}

function buildPsd(width: number, height: number, layers: TestLayerSpec[]): Uint8Array {
  const w = buildHeader(width, height);
  w.u32(0); // Color mode data
  w.u32(0); // Image resources

  const layerInfo = new ByteWriter();
  layerInfo.i16(layers.length);

  const channelBuffers: Uint8Array[] = [];

  for (const layer of layers) {
    const lw = layer.width ?? width;
    const lh = layer.height ?? height;
    const left = layer.left ?? 0;
    const top = layer.top ?? 0;
    const isDivider = layer.dividerType !== undefined && layer.dividerType !== 0;
    const count = isDivider || !layer.rgba ? 0 : lw * lh;

    const r = new Uint8Array(count);
    const g = new Uint8Array(count);
    const b = new Uint8Array(count);
    const a = new Uint8Array(count);

    if (layer.rgba && count > 0) {
      for (let i = 0; i < count; i++) {
        r[i] = layer.rgba[i * 4];
        g[i] = layer.rgba[i * 4 + 1];
        b[i] = layer.rgba[i * 4 + 2];
        a[i] = layer.rgba[i * 4 + 3];
      }
    }

    const chSpecs: { id: number; data: Uint8Array }[] =
      count > 0
        ? [
            { id: -1, data: layer.rle ? encodeChannelRle(a, lw, lh) : encodeChannelRaw(a) },
            { id: 0, data: layer.rle ? encodeChannelRle(r, lw, lh) : encodeChannelRaw(r) },
            { id: 1, data: layer.rle ? encodeChannelRle(g, lw, lh) : encodeChannelRaw(g) },
            { id: 2, data: layer.rle ? encodeChannelRle(b, lw, lh) : encodeChannelRaw(b) },
          ]
        : [];

    layerInfo
      .i32(top)
      .i32(left)
      .i32(count > 0 ? top + lh : top)
      .i32(count > 0 ? left + lw : left)
      .u16(chSpecs.length);

    for (const ch of chSpecs) {
      layerInfo.i16(ch.id).u32(ch.data.length);
      channelBuffers.push(ch.data);
    }

    const extra = new ByteWriter();
    const maskLen = layer.maskLength ?? 0;
    extra.u32(maskLen);
    if (maskLen > 0) extra.raw(new Uint8Array(maskLen));
    extra.u32(0); // blending ranges
    extra.pascalString(layer.name, 4);

    if (layer.unicodeName) extra.raw(buildUnicodeNameBlock(layer.unicodeName));
    if (isDivider) {
      extra.raw(buildInfoBlock('lsct', new ByteWriter().u32(layer.dividerType!).toUint8Array()));
    }
    if (layer.locked) {
      extra.raw(buildInfoBlock('lspf', new ByteWriter().u32(0x01).toUint8Array()));
    }
    if (layer.extraInfoKey) {
      extra.raw(buildInfoBlock(layer.extraInfoKey, new Uint8Array(4)));
    }

    const extraBytes = extra.toUint8Array();
    layerInfo
      .ascii('8BIM')
      .ascii(layer.blendKey ?? 'norm')
      .u8(layer.opacity ?? 255)
      .u8(layer.clipping ?? 0)
      .u8(layer.hidden ? 0x02 : 0x00)
      .u8(0) // filler
      .u32(extraBytes.length)
      .raw(extraBytes);
  }

  for (const buf of channelBuffers) layerInfo.raw(buf);

  const layerInfoBytes = layerInfo.toUint8Array();
  w.u32(layerInfoBytes.length + 4)
    .u32(layerInfoBytes.length)
    .raw(layerInfoBytes);

  // Empty trailing raw composite image data.
  w.u16(0).raw(new Uint8Array(width * height * 4));
  return w.toUint8Array();
}

function solidRgba(width: number, height: number, r: number, g: number, b: number, a = 255): Uint8Array {
  const out = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    out[i * 4] = r;
    out[i * 4 + 1] = g;
    out[i * 4 + 2] = b;
    out[i * 4 + 3] = a;
  }
  return out;
}

describe('PSD import', () => {
  it('validates header fields and rejects invalid or unsupported files', () => {
    expect(() => fromPsd(new Uint8Array(10))).toThrow(PsdError);

    expect(() => fromPsd(buildHeader(4, 4, { sig: 'NOPE' }).toUint8Array())).toThrow(/signature/i);
    expect(() => fromPsd(buildHeader(4, 4, { version: 2 }).toUint8Array())).toThrow(PsdError);
    expect(() => fromPsd(buildHeader(4, 4, { colorMode: 4 }).toUint8Array())).toThrow(PsdError);
    expect(() => fromPsd(buildHeader(4, 4, { depth: 16 }).toUint8Array())).toThrow(PsdError);
    expect(() => fromPsd(buildHeader(99999, 4).toUint8Array())).toThrow(PsdError);
  });

  it('imports a flat RGB PSD from composite image data when there are no layers', () => {
    const w = buildHeader(2, 2, { channels: 4 });
    w.u32(0).u32(0).u32(0); // empty color mode, resources, layer/mask
    w.u16(0); // raw compression
    w.raw([255, 255, 255, 255]); // R
    w.raw([0, 0, 0, 0]); // G
    w.raw([0, 0, 0, 0]); // B
    w.raw([255, 255, 255, 255]); // A

    const { document, warnings } = fromPsd(w.toUint8Array());
    expect(warnings).toEqual([]);
    expect(document.width).toBe(2);
    expect(document.height).toBe(2);
    expect(document.layers).toHaveLength(1);
    expect(document.layers[0].pixels[0]).toBe(pack(255, 0, 0, 255));
  });

  it('imports layers with RLE compression, Unicode names, opacity, locks and blend modes', () => {
    const psd = buildPsd(2, 2, [
      {
        name: 'Sky',
        unicodeName: 'Небо',
        opacity: 128,
        locked: true,
        blendKey: 'mul ',
        rle: true,
        rgba: solidRgba(2, 2, 0, 0, 255, 255),
      },
      {
        name: 'Unknown',
        blendKey: 'hue ',
        hidden: true,
        rgba: solidRgba(2, 2, 255, 0, 0, 255),
      },
    ]);

    const { document, warnings } = fromPsd(psd);
    expect(document.layers).toHaveLength(2);

    const sky = document.layers[0];
    expect(sky.name).toBe('Небо');
    expect(sky.opacity).toBeCloseTo(128 / 255, 3);
    expect(sky.locked).toBe(true);
    expect(sky.blendMode).toBe('multiply');
    expect(sky.pixels[0]).toBe(pack(0, 0, 255, 255));

    const unknown = document.layers[1];
    expect(unknown.visible).toBe(false);
    expect(unknown.blendMode).toBeUndefined();
    expect(warnings.some((w) => w.code === 'unsupportedBlendModes')).toBe(true);
  });

  it('preserves pixels outside canvas bounds in Layer.outside', () => {
    const psd = buildPsd(4, 4, [
      {
        name: 'Shifted',
        left: -2,
        top: 0,
        width: 4,
        height: 2,
        rgba: solidRgba(4, 2, 0, 255, 0, 255),
      },
    ]);

    const { document } = fromPsd(psd);
    const layer = document.layers[0];
    expect(layer.pixels[0]).toBe(pack(0, 255, 0, 255));
    expect(layer.outside).toBeDefined();
    expect(layer.outside?.x).toBe(-2);
    expect(layer.outside?.pixels[0]).toBe(pack(0, 255, 0, 255));
  });

  it('imports nested groups and flattens groups deeper than 4 levels with a warning', () => {
    const layers: TestLayerSpec[] = [
      // Bottom-to-top: 5 bounding dividers, one layer inside, then 5 group headers.
      { name: '</Layer group>', dividerType: 3 },
      { name: '</Layer group>', dividerType: 3 },
      { name: '</Layer group>', dividerType: 3 },
      { name: '</Layer group>', dividerType: 3 },
      { name: '</Layer group>', dividerType: 3 },
      { name: 'Inner', rgba: solidRgba(2, 2, 255, 255, 0, 255) },
      { name: 'G5', dividerType: 1, hidden: true, opacity: 128 },
      { name: 'G4', dividerType: 1, blendKey: 'pass' },
      { name: 'G3', dividerType: 1 },
      { name: 'G2', dividerType: 1 },
      { name: 'G1', dividerType: 1 },
    ];

    const { document, warnings } = fromPsd(buildPsd(2, 2, layers));
    expect(document.groups).toHaveLength(4);
    expect(document.groups?.[0].name).toBe('G1');
    expect(document.groups?.[3].name).toBe('G4');
    expect(document.groups?.[3].blendMode).toBe('pass-through');
    // Inherited state from flattened G5.
    expect(document.layers[0].visible).toBe(false);
    expect(document.layers[0].opacity).toBeCloseTo(128 / 255, 3);
    expect(warnings.some((w) => w.code === 'deepGroupsFlattened')).toBe(true);
  });

  it('restores animation frames from top-level Frame N (X ms) groups and matches layers by name', () => {
    const psd = buildPsd(2, 2, [
      { name: '</Layer group>', dividerType: 3 },
      { name: 'Body', rgba: solidRgba(2, 2, 255, 0, 0, 255) },
      { name: 'Frame 2 (80 ms)', dividerType: 1, hidden: true },
      { name: '</Layer group>', dividerType: 3 },
      { name: 'Body', rgba: solidRgba(2, 2, 0, 0, 255, 255) },
      { name: 'Hat', rgba: solidRgba(2, 2, 0, 255, 0, 255) },
      { name: 'Frame 1 (120 ms)', dividerType: 1 },
    ]);

    const { document } = fromPsd(psd);
    expect(frameCount(document)).toBe(2);
    expect(document.frames?.map((f) => f.duration)).toEqual([120, 80]);
    expect(document.activeFrame).toBe(0);

    const body = document.layers.find((l) => l.name === 'Body')!;
    const hat = document.layers.find((l) => l.name === 'Hat')!;
    expect(celOf(document, body, 0).pixels[0]).toBe(pack(0, 0, 255, 255));
    expect(celOf(document, body, 1).pixels[0]).toBe(pack(255, 0, 0, 255));
    expect(celOf(document, hat, 0).pixels[0]).toBe(pack(0, 255, 0, 255));
    expect(celOf(document, hat, 1).pixels[0]).toBe(0);
  });

  it('emits warnings for masks, clipping, and non-raster layers', () => {
    const psd = buildPsd(2, 2, [
      {
        name: 'Text',
        extraInfoKey: 'TySh',
        maskLength: 20,
        clipping: 1,
        rgba: solidRgba(2, 2, 10, 20, 30, 255),
      },
    ]);

    const { warnings } = fromPsd(psd);
    const codes = new Set(warnings.map((w) => w.code));
    expect(codes.has('unsupportedLayerTypes')).toBe(true);
    expect(codes.has('layerMasksSkipped')).toBe(true);
    expect(codes.has('clippingSkipped')).toBe(true);
  });

  it('rejects a layer whose area exceeds MAX_PSD_LAYER_PIXELS before decoding', () => {
    const side = Math.ceil(Math.sqrt(MAX_PSD_LAYER_PIXELS)) + 1;
    const w = buildHeader(4, 4);
    w.u32(0).u32(0);

    const info = new ByteWriter();
    info.i16(1);
    info.i32(0).i32(0).i32(side).i32(side).u16(0);
    info.ascii('8BIM').ascii('norm').u8(255).u8(0).u8(0).u8(0);
    const extra = new ByteWriter().u32(0).u32(0).pascalString('Huge', 4).toUint8Array();
    info.u32(extra.length).raw(extra);

    const infoBytes = info.toUint8Array();
    w.u32(infoBytes.length + 4)
      .u32(infoBytes.length)
      .raw(infoBytes);

    expect(() => fromPsd(w.toUint8Array())).toThrow(PsdError);
  });
});
