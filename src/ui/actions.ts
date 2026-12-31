import { alpha, toCss, toHex, type Color } from '../engine/color';
import { flatten, flattenFrame } from '../engine/composite';
import {
  createDocument,
  fileNameOf,
  hasBackground,
  isBoard,
  MAX_SIZE,
  type PixelDoc,
} from '../engine/document';
import { DEFAULT_DURATION, MAX_FRAMES, celOf, frameCount } from '../engine/frames';
import type { Editor } from '../engine/editor';
import { uniqueColors, type PixelBlock } from '../engine/region';
import { detectPixelGrid, downscaleToGrid, gridSize } from '../engine/upscale';
import {
  MIN_SPRITE_SHEET_SIDE,
  createAnimatedDocument,
  fitMaxSide,
  resizeBlockNearest,
  sliceSpriteSheet,
  type ImportedFrame,
} from '../engine/import/frames';
import { toAseprite } from '../engine/export/aseprite';
import {
  AsepriteError,
  fromAseprite,
  type AsepriteImportErrorCode,
  type AsepriteWarningCode,
} from '../engine/import/aseprite';
import { PiskelError, fromPiskel, type PiskelImportErrorCode } from '../engine/import/piskel';
import {
  PsdError,
  fromPsd,
  type PsdImportErrorCode,
  type PsdWarningCode,
} from '../engine/import/psd';
import { CODE_EXTENSIONS, codeOf, type CodeLanguage } from '../engine/export/code';
import { MAX_EXPORT_SIZE, renderGeometry, toLayeredSvg, toSvg } from '../engine/export/svg';
import { animatedSvgOf } from '../engine/export/animatedSvg';
import { frameSpriteSheet } from '../engine/export/frames';
import { lottieOf } from '../engine/export/lottie';
import { cutTiles, tiledMap, tiledTileset } from '../engine/export/tileset';
import { exportableLayers, layerSpriteSheet, spriteSheetJson } from '../engine/export/layers';
import { spriteSheetGrid, spriteSheetOutputSize } from '../engine/export/spriteSheet';
import { parsePaletteFile, toGpl, toHexList } from '../engine/palette';
import { t, type MessageKey } from '../i18n';
import { copyHtmlAndPng, copyPng, copyText } from '../io/clipboard';
import { saveFile, safeFileName } from '../io/download';
import { decodeDataUrl, imageToBlock, loadImage, readPixels } from '../io/image';
import { pickFile, pickFiles } from '../io/pickFile';
import { buildEmbedCode, encodeEmbedUrl, encodeShareUrl } from '../io/shareLink';
import { parseSheetJson, sliceSheetFrames } from '../engine/import/sheetJson';
import { referenceFromFile } from '../io/reference';
import { zip } from '../io/zip';
import { canvasToBlob, padCanvas, renderToCanvas } from '../io/png';
import { encodeGif } from '../io/gif';
import { decodeGif } from '../io/gifDecode';
import { FILE_EXTENSION, fileFromJson, fileToJson } from '../storage/fileFormat';
import { layerClipFromHtml, layerClipHtml, pixelClipHtml, pixelClipIdFromHtml } from '../storage/layerClip';
import { dropStarter, showEmptyHome } from './home';
import { openDialog, toast, uiStore } from './uiStore';

/** Every export format, also to check the one read back from a save. */
export const EXPORT_FORMATS = [
  'png',
  'gif',
  'lottie',
  'animated-svg',
  'sequence',
  'frames',
  'svg',
  'aseprite',
  'tileset',
  'layers',
] as const;

export type ExportFormat = (typeof EXPORT_FORMATS)[number];

function formatExtension(format: ExportFormat): string {
  if (format === 'lottie') return 'json';
  if (format === 'animated-svg') return 'svg';
  return format;
}

const PALETTE_FILES = '.hex,.gpl,.txt,text/plain';

const ASEPRITE_WARNING_KEYS: Record<AsepriteWarningCode, MessageKey> = {
  layerMovementLocks: 'toast.asepriteWarningLayerMovementLocks',
  backgroundLayers: 'toast.asepriteWarningBackgroundLayers',
  referenceLayers: 'toast.asepriteWarningReferenceLayers',
  unsupportedBlendModes: 'toast.asepriteWarningUnsupportedBlendModes',
  deepGroupsFlattened: 'toast.asepriteWarningDeepGroupsFlattened',
  deepGroupBlendModes: 'toast.asepriteWarningDeepGroupBlendModes',
  tilemapsSkipped: 'toast.asepriteWarningTilemapsSkipped',
  unsupportedLayerTypes: 'toast.asepriteWarningUnsupportedLayerTypes',
  pixelAspectRatio: 'toast.asepriteWarningPixelAspectRatio',
  animationTags: 'toast.asepriteWarningAnimationTags',
  userData: 'toast.asepriteWarningUserData',
  slices: 'toast.asepriteWarningSlices',
  embeddedIccProfile: 'toast.asepriteWarningEmbeddedIccProfile',
  customColorProfile: 'toast.asepriteWarningCustomColorProfile',
  celOrdering: 'toast.asepriteWarningCelOrdering',
  unsupportedCelTypes: 'toast.asepriteWarningUnsupportedCelTypes',
  preciseCelBounds: 'toast.asepriteWarningPreciseCelBounds',
  unsupportedCelExtraFlags: 'toast.asepriteWarningUnsupportedCelExtraFlags',
  frameDurations: 'toast.asepriteWarningFrameDurations',
  externalFiles: 'toast.asepriteWarningExternalFiles',
  tilesetsSkipped: 'toast.asepriteWarningTilesetsSkipped',
  gridMetadata: 'toast.asepriteWarningGridMetadata',
  unsupportedChunks: 'toast.asepriteWarningUnsupportedChunks',
};

const ASEPRITE_ERROR_KEYS: Record<AsepriteImportErrorCode, MessageKey> = {
  unreadable: 'toast.unreadableAseprite',
  canvasTooLarge: 'toast.asepriteCanvasTooLarge',
  tooManyFrames: 'toast.asepriteTooManyFrames',
  celTooLarge: 'toast.asepriteCelTooLarge',
};

const PISKEL_ERROR_KEYS: Record<PiskelImportErrorCode, MessageKey> = {
  unreadable: 'toast.unreadablePiskel',
  canvasTooLarge: 'toast.piskelCanvasTooLarge',
  tooManyFrames: 'toast.piskelTooManyFrames',
};

const PSD_ERROR_KEYS: Record<PsdImportErrorCode, MessageKey> = {
  unreadable: 'toast.unreadablePsd',
  unsupportedVersion: 'toast.psdUnsupportedVersion',
  unsupportedColorMode: 'toast.psdUnsupportedColorMode',
  unsupportedDepth: 'toast.psdUnsupportedDepth',
  unsupportedCompression: 'toast.psdUnsupportedCompression',
  canvasTooLarge: 'toast.psdCanvasTooLarge',
  layerTooLarge: 'toast.psdLayerTooLarge',
  tooManyFrames: 'toast.psdTooManyFrames',
};

const PSD_WARNING_KEYS: Record<PsdWarningCode, MessageKey> = {
  unsupportedBlendModes: 'toast.psdWarningUnsupportedBlendModes',
  deepGroupsFlattened: 'toast.psdWarningDeepGroupsFlattened',
  unsupportedLayerTypes: 'toast.psdWarningUnsupportedLayerTypes',
  layerMasksSkipped: 'toast.psdWarningLayerMasksSkipped',
  clippingSkipped: 'toast.psdWarningClippingSkipped',
  unsupportedCompression: 'toast.psdWarningUnsupportedCompression',
  nonRasterLayerSkipped: 'toast.psdWarningNonRasterLayerSkipped',
};

/** The palette as a picture: one square per color, in the palette's order. */
const PALETTE_SWATCH_PX = 32;
const PALETTE_SWATCHES_PER_ROW = 8;

function paletteCanvas(colors: Color[]): HTMLCanvasElement {
  const columns = Math.max(1, Math.min(PALETTE_SWATCHES_PER_ROW, colors.length));
  const rows = Math.max(1, Math.ceil(colors.length / PALETTE_SWATCHES_PER_ROW));
  const canvas = document.createElement('canvas');
  canvas.width = columns * PALETTE_SWATCH_PX;
  canvas.height = rows * PALETTE_SWATCH_PX;
  const ctx = canvas.getContext('2d')!;
  colors.forEach((c, i) => {
    ctx.fillStyle = toHex(c);
    ctx.fillRect(
      (i % PALETTE_SWATCHES_PER_ROW) * PALETTE_SWATCH_PX,
      Math.floor(i / PALETTE_SWATCHES_PER_ROW) * PALETTE_SWATCH_PX,
      PALETTE_SWATCH_PX,
      PALETTE_SWATCH_PX,
    );
  });
  return canvas;
}

function uniqueArchiveName(filename: string, usedNames: Set<string>): string {
  const dot = filename.lastIndexOf('.');
  const stem = dot > 0 ? filename.slice(0, dot) : filename;
  const extension = dot > 0 ? filename.slice(dot) : '';

  let name = filename;

  for (let n = 2; usedNames.has(name); n++) {
    name = `${stem} ${n}${extension}`;
  }

  usedNames.add(name);

  return name;
}

/** User-level commands shared by menus, buttons and shortcuts. */
export function createActions(editor: Editor) {
  const doc = () => editor.getState().doc;
  const undoDelete = () => ({ label: t('common.undo'), run: () => editor.restoreDeleted() });
  const baseName = () => safeFileName(doc().name);

  function renderInput(onlyActiveLayer: boolean, quiet = false) {
    const d = doc();
    const pixels = editor.flatten(
      onlyActiveLayer
        ? { onlyLayer: d.layers[d.activeLayer] }
        : { includeBackground: false, skipGuides: true },
    );
    const geometry = renderGeometry(d.width, d.height, d.render.pixelSize, d.render.gap);
    const withBackground = uiStore.get().exportBackground && !onlyActiveLayer && hasBackground(d);
    const background: Color = withBackground ? d.background : 0;
    if (!quiet && geometry.pixelSize !== d.render.pixelSize)
      toast(t('toast.exportShrunk', { size: geometry.pixelSize }));
    return { d, pixels, geometry, background };
  }

  /**
   * The drawing as a picture (PNG). With the background, the layers are laid over it, as on the
   * canvas: a blend mode mixes with it (a Multiply layer darkens it), instead of with nothing and
   * then being put on it as is. The background still fills the gaps between pixels.
   */
  function pictureInput(onlyActiveLayer: boolean, quiet = false) {
    const input = renderInput(onlyActiveLayer, quiet);
    if (!alpha(input.background)) return input;
    return {
      ...input,
      pixels: editor.flatten({ skipGuides: true }),
      background: input.geometry.gap > 0 ? input.background : 0,
    };
  }

  /** The drawing as SVG: its layers and groups kept apart, or the active layer alone. */
  function svgOf(onlyActiveLayer: boolean): string {
    const { d, pixels, geometry, background } = renderInput(onlyActiveLayer);
    return onlyActiveLayer
      ? toSvg(pixels, d.width, d.height, geometry, background)
      : toLayeredSvg(d, geometry, background);
  }

  /** Renders the board's frames one by one, at the pixel size picked, with their durations. */
  function renderFrames(d: PixelDoc, onlyActiveLayer: boolean, quiet = false) {
    const geometry = renderGeometry(d.width, d.height, d.render.pixelSize, d.render.gap);

    if (!quiet && geometry.pixelSize !== d.render.pixelSize) {
      toast(t('toast.exportShrunk', { size: geometry.pixelSize }));
    }

    const withBackground = !onlyActiveLayer && uiStore.get().exportBackground && hasBackground(d);

    function* frames() {
      for (let f = 0; f < frameCount(d); f++) {
        const layer = onlyActiveLayer ? d.layers[d.activeLayer] : undefined;

        const pixels = flattenFrame(
          d,
          f,
          layer
            ? { onlyLayer: { ...layer, pixels: celOf(d, layer, f).pixels } }
            : { includeBackground: withBackground, skipGuides: true },
        );

        const background = withBackground && geometry.gap > 0 ? d.background : 0;

        yield {
          canvas: renderToCanvas(pixels, d.width, d.height, geometry, background),
          duration: d.frames?.[f].duration ?? DEFAULT_DURATION,
        };
      }
    }
    return { geometry, frames: frames() };
  }

  /** Renders the board's frames as standard Lottie JSON. */
  function lottieTextOf(d: PixelDoc, onlyActiveLayer: boolean, quiet = false): string {
    const geometry = renderGeometry(d.width, d.height, d.render.pixelSize, d.render.gap);
    const pixelSizeChanged = geometry.pixelSize !== d.render.pixelSize;

    if (!quiet && pixelSizeChanged) {
      toast(t('toast.exportShrunk', { size: geometry.pixelSize }));
    }

    const exportBackground = uiStore.get().exportBackground;
    const withBackground = !onlyActiveLayer && exportBackground && hasBackground(d);

    const onlyLayer = onlyActiveLayer ? d.layers[d.activeLayer] : undefined;

    const exportOptions = {
      includeBackground: withBackground,
      ...(onlyLayer && { onlyLayer }),
    };

    return lottieOf(d, exportOptions);
  }

  /** Renders the board's frames as a self-contained animated SVG. */
  function animatedSvgTextOf(d: PixelDoc, onlyActiveLayer: boolean, quiet = false): string {
    const geometry = renderGeometry(d.width, d.height, d.render.pixelSize, d.render.gap);

    if (!quiet && geometry.pixelSize !== d.render.pixelSize) {
      toast(t('toast.exportShrunk', { size: geometry.pixelSize }));
    }

    const withBackground = !onlyActiveLayer && uiStore.get().exportBackground && hasBackground(d);
    const onlyLayer = onlyActiveLayer ? d.layers[d.activeLayer] : undefined;

    return animatedSvgOf(d, {
      includeBackground: withBackground,
      ...(onlyLayer && { onlyLayer }),
    });
  }

  /** Renders the board's frames and encodes them as an animated GIF. */
  async function gifBlobOf(d: PixelDoc, onlyActiveLayer: boolean, quiet = false): Promise<Blob> {
    const { geometry, frames } = renderFrames(d, onlyActiveLayer, quiet);

    function* rgba() {
      for (const { canvas, duration } of frames) {
        const context = canvas.getContext('2d');

        if (!context) {
          throw new Error('Unable to read the rendered GIF frame.');
        }

        yield { rgba: context.getImageData(0, 0, geometry.width, geometry.height).data, duration };
      }
    }
    const bytes = await encodeGif(rgba(), geometry.width, geometry.height);

    return new Blob([bytes as BlobPart], { type: 'image/gif' });
  }

  /** Builds a frame sprite sheet and its TexturePacker / Aseprite JSON metadata. */
  async function frameSpriteSheetFiles(
    d: PixelDoc,
    sheetName: string,
    jsonName: string,
    columns: number | null,
    withBackground: boolean,
    onlyLayer?: PixelDoc['layers'][number],
    quiet = false,
  ): Promise<{ name: string; data: Uint8Array }[] | null> {
    const { exportSheetSpacing: spacing, exportSheetPadding: padding, exportSheetPowerOfTwo } = uiStore.get();
    const layout = { spacing, padding };
    const grid = spriteSheetGrid(frameCount(d), columns, d.width, d.height, layout);

    const sheetGeometry = renderGeometry(grid.width, grid.height, d.render.pixelSize, d.render.gap);

    const outputSize = spriteSheetOutputSize(
      sheetGeometry.width,
      sheetGeometry.height,
      exportSheetPowerOfTwo,
    );

    // Check the final dimensions before allocating the combined pixel buffer.
    if (outputSize.width > MAX_EXPORT_SIZE || outputSize.height > MAX_EXPORT_SIZE) {
      toast(t('toast.exportTooLarge', { size: MAX_EXPORT_SIZE }));
      return null;
    }

    if (!quiet && sheetGeometry.pixelSize !== d.render.pixelSize) {
      toast(t('toast.exportShrunk', { size: sheetGeometry.pixelSize }));
    }

    const sheet = frameSpriteSheet(d, grid.columns, {
      ...layout,
      includeBackground: withBackground && !onlyLayer,
      ...(onlyLayer && { onlyLayer }),
    });

    const cellGeometry = renderGeometry(d.width, d.height, sheetGeometry.pixelSize, sheetGeometry.gap);

    // The frame pixels already contain the background.
    // Fill the gaps between pixels with it as well.
    const background = withBackground && !onlyLayer && sheetGeometry.gap > 0 ? d.background : 0;

    const hasMargins = spacing > 0 || padding > 0 || exportSheetPowerOfTwo;
    const canvas = renderToCanvas(
      sheet.pixels,
      sheet.width,
      sheet.height,
      sheetGeometry,
      hasMargins ? 0 : background,
    );
    if (hasMargins && alpha(background)) {
      // Fill pixel gaps within frames, not the transparent margins between them.
      const ctx = canvas.getContext('2d')!;
      const stride = sheetGeometry.pixelSize + sheetGeometry.gap;
      ctx.globalCompositeOperation = 'destination-over';
      ctx.fillStyle = toCss(background);
      for (let i = 0; i < sheet.durations.length; i++) {
        const x = (padding + (i % grid.columns) * (d.width + spacing)) * stride;
        const y = (padding + Math.floor(i / grid.columns) * (d.height + spacing)) * stride;
        ctx.fillRect(x, y, cellGeometry.width, cellGeometry.height);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    const blob = await canvasToBlob(padCanvas(canvas, outputSize.width, outputSize.height));

    const frameNames = sheet.durations.map((_, index) => `frame-${String(index + 1).padStart(4, '0')}.png`);

    const json = spriteSheetJson(
      sheetName,
      frameNames,
      grid.columns,
      cellGeometry,
      sheetGeometry.gap,
      outputSize,
      __APP_VERSION__,
      sheet.durations,
      { ...layout, pixelSize: sheetGeometry.pixelSize },
    );

    return [
      {
        name: sheetName,
        data: new Uint8Array(await blob.arrayBuffer()),
      },
      {
        name: jsonName,
        data: new TextEncoder().encode(json),
      },
    ];
  }

  /**
   * The board's frames as PNGs, named in order after `name` (`slime-01.png`, `slime-02.png`…),
   * with as many digits as the last frame needs, two at least.
   */
  async function pngSequenceOf(d: PixelDoc, name: string, onlyActiveLayer: boolean, quiet = false) {
    const digits = Math.max(2, String(frameCount(d)).length);
    const files: { name: string; data: Uint8Array }[] = [];
    for (const { canvas } of renderFrames(d, onlyActiveLayer, quiet).frames) {
      const png = await canvasToBlob(canvas);
      const n = String(files.length + 1).padStart(digits, '0');
      files.push({ name: `${name}-${n}.png`, data: new Uint8Array(await png.arrayBuffer()) });
    }
    return files;
  }

  /** The drawing as code: the SVG with its layers, the rest made from the drawing merged. */
  function codeText(language: CodeLanguage, onlyActiveLayer: boolean, quiet = false): string {
    const { d, pixels, geometry, background } = renderInput(onlyActiveLayer, quiet);
    const flatSvg = toSvg(pixels, d.width, d.height, geometry, background);
    const svg = onlyActiveLayer ? flatSvg : toLayeredSvg(d, geometry, background);
    return codeOf(language, { name: d.name, width: d.width, height: d.height, pixels, svg, flatSvg });
  }

  function isAsepriteFile(file: File): boolean {
    return /\.(?:ase|aseprite)$/i.test(file.name);
  }

  function isPiskelFile(file: File): boolean {
    return /\.piskel$/i.test(file.name);
  }

  function isPsdFile(file: File): boolean {
    return /\.psd$/i.test(file.name);
  }

  function isImageFile(file: File): boolean {
    return file.type.startsWith('image/') || /\.(?:png|jpe?g|gif|webp|bmp|avif)$/i.test(file.name);
  }

  function isGifFile(file: File): boolean {
    return file.type === 'image/gif' || /\.gif$/i.test(file.name);
  }

  async function openAsepriteFile(file: File): Promise<boolean> {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const result = await fromAseprite(bytes);
      const name = file.name.replace(/\.(?:ase|aseprite)$/i, '').trim() || 'Untitled';

      result.document.name = name;

      editor.addDocument(result.document);

      if (result.warnings.length) {
        const warnings = result.warnings.map(({ code, values }) => t(ASEPRITE_WARNING_KEYS[code], values));

        toast(t('toast.asepriteOpenedWithWarnings', { name: file.name }), undefined, {
          label: t('toast.asepriteWarningDetails', { count: warnings.length }),
          items: warnings,
        });
      } else {
        toast(t('toast.opened', { name: file.name }));
      }

      return true;
    } catch (error) {
      if (error instanceof AsepriteError) {
        toast(t(ASEPRITE_ERROR_KEYS[error.code], error.values));
      } else {
        toast(t('toast.unreadableAseprite'));
      }

      return false;
    }
  }

  async function openPiskelFile(file: File): Promise<boolean> {
    try {
      const text = await file.text();
      const doc = await fromPiskel(text, decodeDataUrl);
      const fallbackName = file.name.replace(/\.piskel$/i, '').trim() || 'Untitled';

      if (doc.name === 'Untitled') {
        doc.name = fallbackName;
      }

      editor.addDocument(doc);
      toast(t('toast.opened', { name: file.name }));
      return true;
    } catch (error) {
      if (error instanceof PiskelError) {
        toast(t(PISKEL_ERROR_KEYS[error.code], error.values));
      } else {
        toast(t('toast.unreadablePiskel'));
      }

      return false;
    }
  }

  async function openPsdFile(file: File): Promise<boolean> {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const result = fromPsd(bytes);
      const name = file.name.replace(/\.psd$/i, '').trim() || 'Untitled';

      result.document.name = name;
      editor.addDocument(result.document);

      if (result.warnings.length) {
        const warnings = result.warnings.map(({ code, values }) => t(PSD_WARNING_KEYS[code], values));

        toast(t('toast.psdOpenedWithWarnings', { name: file.name }), undefined, {
          label: t('toast.psdWarningDetails', { count: warnings.length }),
          items: warnings,
        });
      } else {
        toast(t('toast.opened', { name: file.name }));
      }

      return true;
    } catch (error) {
      if (error instanceof PsdError) {
        toast(t(PSD_ERROR_KEYS[error.code], error.values));
      } else {
        toast(t('toast.unreadablePsd'));
      }

      return false;
    }
  }

  /** Replaces the palette with a .hex, .gpl or .txt file (picked, or dropped on the canvas). */
  async function importPalette(file?: File | null) {
    const f = file ?? (await pickFile(PALETTE_FILES));
    if (!f) return;
    const colors = parsePaletteFile(await f.text());
    if (!colors.length) {
      toast(t('toast.noPaletteColors'));
      return;
    }
    editor.setPaletteColors(colors);
    toast(t('toast.colorsImported', { count: colors.length }));
  }

  /**
   * "Use as reference" in the toast after an image became pixels: takes the pixels back out, then
   * puts the image, sharp, under the drawing. `undoImport` removes what the import added.
   */
  const asReferenceAction = (file: File, undoImport: () => void) => ({
    label: t('reference.useInstead'),
    run: () => {
      undoImport();
      void actions.addReference(file);
    },
  });

  /** Removes the layer an image was just pasted on: an undo if nothing happened since, else a delete. */
  function removePastedLayer(): () => void {
    const s = editor.getState();
    const docId = s.doc.id;
    const layerId = s.doc.layers[s.doc.activeLayer].id;
    const revision = s.revision;
    return () => {
      if (editor.getState().revision === revision) return editor.undo();
      editor.switchBoard(docId);
      const i = editor.getState().doc.layers.findIndex((l) => l.id === layerId);
      if (i < 0) return;
      editor.setActiveLayer(i);
      editor.deleteLayers();
    };
  }

  async function report(filename: string, result: Promise<string>) {
    const status = await result;

    switch (status) {
      case 'saved':
        toast(t('toast.saved', { name: filename }));
        break;
      case 'cancelled':
        toast(t('toast.downloadCancelled'));
        break;
      default:
        toast(t('toast.downloadBusy'));
    }

    return status;
  }

  function showShareTooLarge() {
    toast(t('toast.shareTooLarge'), {
      label: t('toast.shareTooLargeAction'),
      run: () => {
        const filename = `${safeFileName(fileNameOf(doc()))}${FILE_EXTENSION}`;
        const fileJson = fileToJson(editor.fileBoards());

        void report(filename, saveFile(filename, fileJson, 'application/json'));
      },
    });
  }

  async function copyShareOutput(value: string, successKey: MessageKey) {
    const copied = await copyText(value);
    toast(t(copied ? successKey : 'toast.shareClipboardFailed'));
  }

  /** Adds a new document from a pixel block and shows a toast (with "Use as reference" if from an imported file). */
  function addDocumentFromBlock(
    block: PixelBlock & { scaled?: boolean },
    name: string,
    message: string,
    file?: File | null,
    asNewFile = false,
  ) {
    const previous = doc().id;
    const next = createDocument(name, block.width, block.height, t('default.image'));
    next.layers[0].pixels.set(block.pixels);
    editor.addDocument(next);
    if (asNewFile || !file) return toast(message);
    toast(
      message,
      asReferenceAction(file, () => {
        editor.discardFile(next.id);
        editor.switchBoard(previous);
      }),
    );
  }

  /** Imports an HTMLImageElement directly as a new document, scaling if larger than MAX_SIZE. */
  function addImageAsFile(img: HTMLImageElement, name: string, file?: File | null, asNewFile = false) {
    const block = imageToBlock(img, MAX_SIZE, MAX_SIZE);
    addDocumentFromBlock(
      block,
      name,
      block.scaled
        ? t('toast.imageShrunk', { w: block.width, h: block.height, max: MAX_SIZE })
        : t('toast.imageAsFile', { w: block.width, h: block.height }),
      file,
      asNewFile,
    );
  }

  /** Decodes and imports an animated GIF into a multi-frame PixelDoc, offering pixel recovery when upscaled. */
  async function importAnimatedGif(file: File, name: string): Promise<boolean> {
    let decoded: ReturnType<typeof decodeGif> = null;
    try {
      decoded = decodeGif(new Uint8Array(await file.arrayBuffer()));
    } catch {
      return false;
    }
    if (!decoded || decoded.frames.length <= 1) return false;

    let grid: ReturnType<typeof detectPixelGrid> = null;
    let previewFrame = decoded.frames[0];
    for (const candidate of decoded.frames.slice(0, 10)) {
      const detected = detectPixelGrid(candidate.pixels, decoded.width, decoded.height);
      if (detected) {
        grid = detected;
        previewFrame = candidate;
        break;
      }
    }
    const detectedSize = grid && gridSize(decoded.width, decoded.height, grid);
    const canRecover = Boolean(
      grid && detectedSize && detectedSize.width <= MAX_SIZE && detectedSize.height <= MAX_SIZE,
    );

    let targetWidth = decoded.width;
    let targetHeight = decoded.height;
    let importedFrames: ImportedFrame[] = decoded.frames;
    let recoveredScale: number | null = null;
    let shrunk = decoded.shrunk;

    if (canRecover && grid) {
      const usedGrid = await new Promise<typeof grid | null>((resolve) =>
        openDialog({
          type: 'upscaled',
          image: { width: decoded.width, height: decoded.height, pixels: previewFrame.pixels },
          grid,
          onRecover: (_block, nextGrid) => resolve(nextGrid),
          onKeep: () => resolve(null),
        }),
      );
      if (usedGrid) {
        const recoveredSize = gridSize(decoded.width, decoded.height, usedGrid);
        targetWidth = recoveredSize.width;
        targetHeight = recoveredSize.height;
        recoveredScale = usedGrid.scale;
        importedFrames = decoded.frames.map((frame) => ({
          pixels: downscaleToGrid(frame.pixels, decoded.width, decoded.height, usedGrid).pixels,
          duration: frame.duration,
        }));
      }
    }

    if (recoveredScale === null && !shrunk) {
      const fitted = fitMaxSide(targetWidth, targetHeight, MAX_SIZE);
      if (fitted.scaled) {
        shrunk = true;
        importedFrames = importedFrames.map((frame) => ({
          pixels: resizeBlockNearest(frame.pixels, targetWidth, targetHeight, fitted.width, fitted.height),
          duration: frame.duration,
        }));
        targetWidth = fitted.width;
        targetHeight = fitted.height;
      }
    }

    const next = createAnimatedDocument(name, targetWidth, targetHeight, importedFrames, t('default.image'));
    editor.addDocument(next);
    if (decoded.truncated) {
      toast(t('toast.gifFramesTrimmed', { max: MAX_FRAMES }));
    } else if (recoveredScale !== null) {
      toast(
        t('toast.gifPixelsRecovered', {
          count: importedFrames.length,
          w: targetWidth,
          h: targetHeight,
          scale: recoveredScale,
        }),
      );
    } else if (shrunk) {
      toast(
        t('toast.gifShrunk', {
          count: importedFrames.length,
          w: targetWidth,
          h: targetHeight,
          max: MAX_SIZE,
        }),
      );
    } else {
      toast(t('toast.gifImported', { count: importedFrames.length, w: targetWidth, h: targetHeight }));
    }
    return true;
  }

  const actions = {
    async exportImage(format: ExportFormat, onlyActiveLayer = false) {
      if (format === 'tileset') return actions.exportTileset(onlyActiveLayer);
      if (format === 'layers') return actions.exportLayers();
      if (format === 'frames') return actions.exportFrames(onlyActiveLayer);

      const filename = `${baseName()}.${formatExtension(format)}`;

      // A PNG per frame, in a .zip.
      if (format === 'sequence') {
        const zipName = `${baseName()}.zip`;
        const files = await pngSequenceOf(doc(), baseName(), onlyActiveLayer);
        await report(zipName, saveFile(zipName, new Blob([zip(files) as BlobPart]), 'application/zip'));
        return;
      }

      // Aseprite: the layers as they are, to keep working on them there.
      if (format === 'aseprite') {
        const d = doc();

        const bytes = await toAseprite(d, {
          palette: editor.getState().palette.colors,
          background: uiStore.get().exportBackground && hasBackground(d) ? d.background : undefined,
        });

        await report(filename, saveFile(filename, new Blob([bytes as BlobPart])));
        return;
      }

      if (format === 'gif') {
        const blob = await gifBlobOf(doc(), onlyActiveLayer);
        await report(filename, saveFile(filename, blob, 'image/gif'));
        return;
      }

      if (format === 'lottie') {
        await report(filename, saveFile(filename, lottieTextOf(doc(), onlyActiveLayer), 'application/json'));
        return;
      }

      if (format === 'animated-svg') {
        await report(
          filename,
          saveFile(filename, animatedSvgTextOf(doc(), onlyActiveLayer), 'image/svg+xml'),
        );
        return;
      }

      if (format === 'svg') {
        await report(filename, saveFile(filename, svgOf(onlyActiveLayer), 'image/svg+xml'));
        return;
      }

      const { d, pixels, geometry, background } = pictureInput(onlyActiveLayer);
      const blob = await canvasToBlob(renderToCanvas(pixels, d.width, d.height, geometry, background));

      await report(filename, saveFile(filename, blob, 'image/png'));
    },

    /**
     * Every board of the file in one .zip, each in `format` (PNG, SVG or Aseprite) and named after
     * it, as each would be exported on its own: its pixel size, the background if asked for. A PNG
     * sequence goes in a folder per board.
     */
    async exportAllBoards(format: Exclude<ExportFormat, 'tileset' | 'layers'>) {
      const boards = editor.fileBoards().filter(isBoard);
      const used = new Set<string>();
      const usedFrameNames = new Set<string>();
      const nameOf = (d: PixelDoc) => {
        const base = safeFileName(d.name) || 'board';
        const extension = formatExtension(format);
        let name = base;
        for (let n = 2; used.has(name); n++) name = `${base} ${n}`;
        used.add(name);
        return `${name}.${extension}`;
      };
      const withBackground = (d: PixelDoc) => uiStore.get().exportBackground && hasBackground(d);
      const files = [];
      for (const d of boards) {
        if (format === 'frames') {
          const base = safeFileName(d.name) || 'board';
          const sheetName = uniqueArchiveName(`${base}-sprite-sheet.png`, usedFrameNames);
          const jsonName = uniqueArchiveName(`${base}-sprite-sheet.json`, usedFrameNames);
          const frameFiles = await frameSpriteSheetFiles(
            d,
            sheetName,
            jsonName,
            uiStore.get().exportSheetColumns,
            withBackground(d),
            undefined,
            true,
          );

          // Do not create a partial archive if one board cannot be exported.
          if (!frameFiles) return;

          files.push(...frameFiles);
          continue;
        }
        if (format === 'sequence') {
          const name = nameOf(d).slice(0, -'.sequence'.length);
          for (const file of await pngSequenceOf(d, name, false, true))
            files.push({ name: `${name}/${file.name}`, data: file.data });
          continue;
        }
        if (format === 'lottie') {
          const name = nameOf(d);
          files.push({ name, data: new TextEncoder().encode(lottieTextOf(d, false, true)) });
          continue;
        }
        if (format === 'animated-svg') {
          const name = nameOf(d);
          files.push({ name, data: new TextEncoder().encode(animatedSvgTextOf(d, false, true)) });
          continue;
        }
        const geometry = renderGeometry(d.width, d.height, d.render.pixelSize, d.render.gap);
        const background: Color = withBackground(d) ? d.background : 0;
        let data: Uint8Array;
        if (format === 'aseprite')
          data = await toAseprite(d, {
            // The file's palette, or the drawing's colors when that's its palette (stored empty).
            palette: d.palette?.colors.length
              ? d.palette.colors
              : uniqueColors(flatten(d, { includeBackground: false, skipGuides: true })),
            background: withBackground(d) ? d.background : undefined,
          });
        else if (format === 'svg') {
          data = new TextEncoder().encode(toLayeredSvg(d, geometry, background));
        } else if (format === 'gif') {
          const blob = await gifBlobOf(d, false, true);
          data = new Uint8Array(await blob.arrayBuffer());
        } else {
          // Over the background when it's included, as on the canvas (see pictureInput).
          const over = alpha(background) > 0;
          const pixels = flatten(d, { includeBackground: over, skipGuides: true });

          const png = await canvasToBlob(
            renderToCanvas(pixels, d.width, d.height, geometry, over && geometry.gap > 0 ? background : 0),
          );
          data = new Uint8Array(await png.arrayBuffer());
        }
        files.push({ name: nameOf(d), data });
      }

      const filename = `${safeFileName(fileNameOf(doc()))}.zip`;
      await report(filename, saveFile(filename, new Blob([zip(files) as BlobPart]), 'application/zip'));
    },

    /** Exports all animation frames as one sprite sheet and its JSON metadata. */
    async exportFrames(onlyActiveLayer = false) {
      const d = doc();
      const name = baseName();

      const withBackground = !onlyActiveLayer && uiStore.get().exportBackground && hasBackground(d);

      const files = await frameSpriteSheetFiles(
        d,
        `${name}-sprite-sheet.png`,
        `${name}-sprite-sheet.json`,
        uiStore.get().exportSheetColumns,
        withBackground,
        onlyActiveLayer ? d.layers[d.activeLayer] : undefined,
      );

      if (!files) return;

      const filename = `${name}.zip`;
      await report(filename, saveFile(filename, new Blob([zip(files) as BlobPart]), 'application/zip'));
    },

    /**
     * Exports visible layers as individual PNGs and a sprite sheet (as many on a row as asked), with
     * the sheet's JSON for game engines, bundled into one .zip.
     */
    async exportLayers() {
      const d = doc();
      const layers = exportableLayers(d);

      if (!layers.length) {
        toast(t('toast.noVisibleLayers'));
        return;
      }

      const columns = uiStore.get().exportSheetColumns;
      const {
        exportSheetSpacing: spacing,
        exportSheetPadding: padding,
        exportSheetPowerOfTwo,
      } = uiStore.get();
      const layout = { spacing, padding };
      const grid = spriteSheetGrid(layers.length, columns, d.width, d.height, layout);
      const sheetGeometry = renderGeometry(grid.width, grid.height, d.render.pixelSize, d.render.gap);

      const outputSize = spriteSheetOutputSize(
        sheetGeometry.width,
        sheetGeometry.height,
        exportSheetPowerOfTwo,
      );

      // renderGeometry stops shrinking at 1×, so the sheet may still exceed the limit.
      // Check dimensions before allocating layer pixel buffers or the combined sprite sheet.
      if (outputSize.width > MAX_EXPORT_SIZE || outputSize.height > MAX_EXPORT_SIZE) {
        toast(t('toast.exportTooLarge', { size: MAX_EXPORT_SIZE }));
        return;
      }

      const sheet = layerSpriteSheet(d, layers, columns, layout);
      const layerGeometry = renderGeometry(d.width, d.height, sheetGeometry.pixelSize, sheetGeometry.gap);

      if (sheetGeometry.pixelSize !== d.render.pixelSize)
        toast(t('toast.exportShrunk', { size: sheetGeometry.pixelSize }));

      const usedNames = new Set<string>();

      const uniqueName = (filename: string): string => {
        const dot = filename.lastIndexOf('.');
        const stem = dot > 0 ? filename.slice(0, dot) : filename;
        const extension = dot > 0 ? filename.slice(dot) : '';
        let name = filename;

        for (let n = 2; usedNames.has(name); n++) {
          name = `${stem} ${n}${extension}`;
        }

        usedNames.add(name);
        return name;
      };

      // Reserve the sprite sheet's names before assigning layer filenames.
      const sheetName = uniqueName(`${baseName()}-sprite-sheet.png`);
      const jsonName = uniqueName(`${baseName()}-sprite-sheet.json`);
      const layerNames = sheet.layers.map((layer) => `${safeFileName(layer.name)}.png`);
      const filenames = layerNames.map(uniqueName);

      const files: { name: string; data: Uint8Array }[] = [];

      for (const [index, layer] of sheet.layers.entries()) {
        const pixels = flatten(d, { onlyLayer: layer });
        const canvas = renderToCanvas(pixels, d.width, d.height, layerGeometry);
        const blob = await canvasToBlob(canvas);

        files.push({
          name: filenames[index],
          data: new Uint8Array(await blob.arrayBuffer()),
        });
      }

      const sheetCanvas = renderToCanvas(sheet.pixels, sheet.width, sheet.height, sheetGeometry);
      const sheetBlob = await canvasToBlob(padCanvas(sheetCanvas, outputSize.width, outputSize.height));

      files.push({
        name: sheetName,
        data: new Uint8Array(await sheetBlob.arrayBuffer()),
      });
      const json = spriteSheetJson(
        sheetName,
        filenames,
        grid.columns,
        layerGeometry,
        sheetGeometry.gap,
        outputSize,
        __APP_VERSION__,
        undefined,
        { ...layout, pixelSize: sheetGeometry.pixelSize },
      );
      files.push({ name: jsonName, data: new TextEncoder().encode(json) });

      const filename = `${baseName()}.zip`;

      await report(filename, saveFile(filename, new Blob([zip(files) as BlobPart]), 'application/zip'));
    },

    /**
     * The drawing cut into tiles, for Godot and Tiled: a .zip with the sheet (PNG, at 1×), a Tiled
     * tileset (.tsj) and a Tiled map (.tmj) that draws the drawing again from it.
     */
    async exportTileset(onlyActiveLayer = false) {
      const d = doc();
      const name = baseName();
      const { exportTileWidth, exportTileHeight, exportTileDrop } = uiStore.get();
      const pixels = editor.flatten(
        onlyActiveLayer
          ? { onlyLayer: d.layers[d.activeLayer] }
          : { includeBackground: false, skipGuides: true },
      );
      const tiles = cutTiles(pixels, d.width, d.height, {
        tileWidth: exportTileWidth,
        tileHeight: exportTileHeight,
        dropEmpty: exportTileDrop,
        dropRepeats: exportTileDrop,
      });
      if (!tiles.tiles.length) return toast(t('toast.emptyTileset'));
      const { sheet, sheetWidth: w, sheetHeight: h } = tiles;
      const png = await canvasToBlob(renderToCanvas(sheet, w, h, renderGeometry(w, h, 1, 0), 0));
      const text = (s: string) => new TextEncoder().encode(s);
      const bytes = zip([
        { name: `${name}.png`, data: new Uint8Array(await png.arrayBuffer()) },
        { name: `${name}.tsj`, data: text(tiledTileset(tiles, name, `${name}.png`)) },
        { name: `${name}.tmj`, data: text(tiledMap(tiles, `${name}.tsj`)) },
      ]);
      const filename = `${name}.zip`;
      await report(filename, saveFile(filename, new Blob([bytes as BlobPart]), 'application/zip'));
    },

    /** The code's text, for the Export dialog's preview: no toast for a size that shrinks. */
    codePreview(language: CodeLanguage, onlyActiveLayer = false): string {
      return codeText(language, onlyActiveLayer, true);
    },

    async copyCode(language: CodeLanguage, onlyActiveLayer = false) {
      const code = codeText(language, onlyActiveLayer);
      if (await copyText(code)) toast(t('toast.codeCopied'));
      else
        openDialog({
          type: 'output',
          title: t('output.copyCodeTitle'),
          message: t('output.copyCodeBlocked'),
          text: code,
        });
    },

    async downloadCode(language: CodeLanguage, onlyActiveLayer = false) {
      const filename = `${baseName()}.${CODE_EXTENSIONS[language]}`;
      const type =
        language === 'svg' ? 'image/svg+xml' : language === 'json' ? 'application/json' : 'text/plain';
      await report(filename, saveFile(filename, codeText(language, onlyActiveLayer), type));
    },

    async copySvg(onlyActiveLayer = false) {
      const svg = svgOf(onlyActiveLayer);
      if (await copyText(svg)) toast(t('toast.svgCopied'));
      else
        openDialog({
          type: 'output',
          title: t('output.copySvgTitle'),
          message: t('output.copySvgBlocked'),
          text: svg,
        });
    },

    async copyPng(onlyActiveLayer = false) {
      const { d, pixels, geometry, background } = pictureInput(onlyActiveLayer);
      const canvas = renderToCanvas(pixels, d.width, d.height, geometry, background);
      if (await copyPng(await canvasToBlob(canvas))) toast(t('toast.pngCopied'));
      else
        openDialog({
          type: 'output',
          title: t('output.copyPngTitle'),
          message: t('output.copyPngBlocked'),
          image: canvas.toDataURL('image/png'),
        });
    },

    /** One of the user's own palettes from a .hex, .gpl or .txt file, named after the file. */
    async newPaletteFromFile() {
      const f = await pickFile(PALETTE_FILES);
      if (!f) return;
      const colors = parsePaletteFile(await f.text());
      if (!colors.length) return toast(t('toast.noPaletteColors'));
      editor.savePalette(f.name.replace(/\.[^.]+$/, ''), colors);
      toast(t('toast.colorsImported', { count: colors.length }));
    },

    /** `.hex` (one hex code per line, Lospec) or `.gpl` (GIMP, Aseprite, Krita). */
    async exportPalette(format: 'hex' | 'gpl' | 'png' = 'hex') {
      const colors = editor.getState().palette.colors;
      const filename = `${baseName()}-palette.${format}`;
      if (format === 'png') {
        const blob = await canvasToBlob(paletteCanvas(colors));
        await report(filename, saveFile(filename, blob, 'image/png'));
        return;
      }
      const content = format === 'gpl' ? toGpl(colors, `${doc().name} palette`) : toHexList(colors);
      await report(filename, saveFile(filename, content, 'text/plain'));
    },

    importPalette,

    async saveDocument() {
      // The whole file, all its boards.
      const filename = `${safeFileName(fileNameOf(doc()))}${FILE_EXTENSION}`;
      await report(filename, saveFile(filename, fileToJson(editor.fileBoards()), 'application/json'));
    },

    async sendToGallery() {
      const current = doc();
      const name = fileNameOf(current);
      const size = `${current.width}×${current.height}`;
      const filename = `${safeFileName(name)}${FILE_EXTENSION}`;

      const result = await report(
        filename,
        saveFile(filename, fileToJson(editor.fileBoards()), 'application/json'),
      );

      if (result !== 'saved') return;

      openDialog({ type: 'sendToGallery', name, size });
    },

    async shareLink() {
      // The whole file, all its boards and frames.
      const baseUrl = `${location.origin}${location.pathname}`;
      const fileJson = fileToJson(editor.fileBoards());
      const result = await encodeShareUrl(fileJson, baseUrl);

      if (!result.ok) {
        showShareTooLarge();
        return;
      }

      await copyShareOutput(result.url, 'toast.shareCopied');
    },

    async copyEmbedLink() {
      const baseUrl = `${location.origin}${location.pathname}`;
      const fileJson = fileToJson(editor.fileBoards());
      const result = await encodeEmbedUrl(fileJson, baseUrl);

      if (!result.ok) {
        showShareTooLarge();
        return;
      }

      await copyShareOutput(result.url, 'toast.embedLinkCopied');
    },

    async copyEmbedCode() {
      const baseUrl = `${location.origin}${location.pathname}`;
      const currentDoc = doc();
      const fileJson = fileToJson(editor.fileBoards());
      const result = await encodeEmbedUrl(fileJson, baseUrl);

      if (!result.ok) {
        showShareTooLarge();
        return;
      }

      const code = buildEmbedCode(result.url, currentDoc.width, currentDoc.height, fileNameOf(currentDoc));
      await copyShareOutput(code, 'toast.embedCodeCopied');
    },

    /** Each of the given files as its own .baipix, in one .zip: a copy of the drawings kept in the browser. */
    async downloadAllFiles(fileIds: string[]) {
      const used = new Set<string>();
      const encoder = new TextEncoder();
      const files = fileIds
        .map((id) => editor.boardsOfFile(id))
        .filter((boards) => boards.length > 0)
        .map((boards) => ({
          name: uniqueArchiveName(
            `${safeFileName(fileNameOf(boards[0])) || 'drawing'}${FILE_EXTENSION}`,
            used,
          ),
          data: encoder.encode(fileToJson(boards)),
        }));
      if (!files.length) return;
      const filename = `baipix-${new Date().toISOString().slice(0, 10)}.zip`;
      await report(filename, saveFile(filename, new Blob([zip(files) as BlobPart]), 'application/zip'));
    },

    async openDocument() {
      const file = await pickFile(`${FILE_EXTENSION},application/json,.ase,.aseprite,.piskel,.psd`);
      if (!file) return;

      if (isAsepriteFile(file)) {
        await openAsepriteFile(file);
        return;
      }

      if (isPiskelFile(file)) {
        await openPiskelFile(file);
        return;
      }

      if (isPsdFile(file)) {
        await openPsdFile(file);
        return;
      }

      try {
        editor.addDocuments(fileFromJson(await file.text()));
        toast(t('toast.opened', { name: file.name }));
      } catch {
        toast(t('toast.notBaipix'));
      }
    },

    openAsepriteDocument: openAsepriteFile,

    openPiskelDocument: openPiskelFile,

    openPsdDocument: openPsdFile,

    /** Same size as the canvas: added as a layer (unless `asNewFile`). Otherwise: a new file. */
    async importImage(file?: File | null, asNewFile = false) {
      // Aseprite, Piskel and PSD files are offered too: it's where people look for them (they open as a new file).
      const f = file ?? (await pickFile('image/*,.ase,.aseprite,.piskel,.psd'));
      if (!f) return;
      if (isAsepriteFile(f)) {
        await openAsepriteFile(f);
        return;
      }

      if (isPiskelFile(f)) {
        await openPiskelFile(f);
        return;
      }

      if (isPsdFile(f)) {
        await openPsdFile(f);
        return;
      }

      if (/\.(hex|gpl)$/i.test(f.name)) {
        await importPalette(f);
        return;
      }
      if (f.name.endsWith(FILE_EXTENSION)) {
        try {
          editor.addDocuments(fileFromJson(await f.text()));
        } catch {
          toast(t('toast.notBaipix'));
        }
        return;
      }
      if (!isImageFile(f)) {
        toast(t('toast.notImage'));
        return;
      }
      const name = f.name.replace(/\.[^.]+$/, '') || t('default.image');

      if (isGifFile(f) && (await importAnimatedGif(f, name))) {
        return;
      }

      let img: HTMLImageElement;
      try {
        img = await loadImage(f);
      } catch {
        toast(t('toast.unreadableImage'));
        return;
      }
      const d = doc();
      if (!asNewFile && img.naturalWidth === d.width && img.naturalHeight === d.height) {
        editor.paste(imageToBlock(img, d.width, d.height), name);
        editor.deselect();
        editor.setTool('pencil');
        toast(t('toast.imageAsLayer'), asReferenceAction(f, removePastedLayer()));
        return;
      }

      // Pixel art scaled up (a screenshot, an export at 800%): offer to bring it back to its pixels.
      const full = readPixels(img);
      const grid = full && detectPixelGrid(full.pixels, full.width, full.height);
      const size = full && grid && gridSize(full.width, full.height, grid);
      if (!full || !grid || !size || size.width > MAX_SIZE || size.height > MAX_SIZE) {
        addImageAsFile(img, name, f, asNewFile);
        return;
      }
      // Settles once a choice is made, so callers know whether a file was added.
      await new Promise<void>((resolve) =>
        openDialog({
          type: 'upscaled',
          image: full,
          grid,
          onRecover: (block) => {
            addDocumentFromBlock(
              block,
              name,
              t('toast.pixelsRecovered', { w: block.width, h: block.height, scale: grid.scale }),
              f,
              asNewFile,
            );
            resolve();
          },
          onKeep: () => {
            addImageAsFile(img, name, f, asNewFile);
            resolve();
          },
        }),
      );
    },

    /** Slices a sprite sheet into frames by cell dimensions or columns/rows. */
    async importSpriteSheet(file?: File | null) {
      // The picture, and the data file that often comes with it (its frames and their durations).
      const picked = file ? [file] : await pickFiles('image/*,.json,application/json');
      const isJson = (x: File) => /\.json$/i.test(x.name) || x.type === 'application/json';
      const f = picked.find((x) => !isJson(x));
      const jsonFile = picked.find(isJson);
      if (!f) return;
      if (!isImageFile(f)) {
        toast(t('toast.notImage'));
        return;
      }
      let img: HTMLImageElement;
      try {
        img = await loadImage(f);
      } catch {
        toast(t('toast.unreadableImage'));
        return;
      }
      const name = f.name.replace(/\.[^.]+$/, '') || t('default.image');
      const full = readPixels(img);
      if (!full) {
        addImageAsFile(img, name, f);
        return;
      }

      let working: PixelBlock = full;
      let recoveredScale: number | null = null;
      const grid = detectPixelGrid(full.pixels, full.width, full.height);
      const size = grid && gridSize(full.width, full.height, grid);
      if (grid && size && size.width <= MAX_SIZE && size.height <= MAX_SIZE) {
        const recovered = await new Promise<{ block: PixelBlock; scale: number } | null>((resolve) =>
          openDialog({
            type: 'upscaled',
            image: full,
            grid,
            onRecover: (block, usedGrid) => resolve({ block, scale: usedGrid.scale }),
            onKeep: () => resolve(null),
          }),
        );
        if (recovered) {
          working = recovered.block;
          recoveredScale = recovered.scale;
        }
      }

      const singleImage = () => {
        if (recoveredScale !== null) {
          const fitted = fitMaxSide(working.width, working.height, MAX_SIZE);
          const block: PixelBlock & { scaled?: boolean } = fitted.scaled
            ? {
                width: fitted.width,
                height: fitted.height,
                pixels: resizeBlockNearest(
                  working.pixels,
                  working.width,
                  working.height,
                  fitted.width,
                  fitted.height,
                ),
                scaled: true,
              }
            : working;
          addDocumentFromBlock(
            block,
            name,
            t('toast.pixelsRecovered', { w: block.width, h: block.height, scale: recoveredScale }),
            f,
          );
        } else {
          addImageAsFile(img, name, f);
        }
      };

      if (working.width < MIN_SPRITE_SHEET_SIDE && working.height < MIN_SPRITE_SHEET_SIDE) {
        singleImage();
        return;
      }

      // The data file's numbers are in the sheet's pixels: divided by the scale when it was enlarged.
      const readJson = async (jf: File) => {
        const frames = parseSheetJson(await jf.text());
        return (
          frames &&
          sliceSheetFrames(working.pixels, working.width, working.height, frames, recoveredScale ?? 1)
        );
      };
      const first = jsonFile && (await readJson(jsonFile));
      if (jsonFile && !first) toast(t('spriteSheet.jsonUnreadable'));
      const addFrames = (frameList: ImportedFrame[], cellWidth: number, cellHeight: number) => {
        const next = createAnimatedDocument(name, cellWidth, cellHeight, frameList, t('default.image'));
        editor.addDocument(next);
        toast(t('toast.spriteSheetImported', { count: frameList.length, w: cellWidth, h: cellHeight }));
      };

      await new Promise<void>((resolve) =>
        openDialog({
          type: 'spriteSheet',
          image: working,
          ...(jsonFile && first && { json: { name: jsonFile.name, slice: first } }),
          readJson,
          onFrames: (slice) => {
            addFrames(slice.frames, slice.cellWidth, slice.cellHeight);
            resolve();
          },
          onSlice: (cellWidth, cellHeight, cols, rows, duration) => {
            const cells = sliceSpriteSheet(
              working.pixels,
              working.width,
              working.height,
              cellWidth,
              cellHeight,
              cols,
              rows,
            );
            const frameList: ImportedFrame[] = cells.map((pixels) => ({ pixels, duration }));
            if (frameList.length <= 1) {
              const single: PixelBlock = {
                width: cellWidth,
                height: cellHeight,
                pixels: frameList[0].pixels,
              };
              addDocumentFromBlock(
                single,
                name,
                recoveredScale !== null
                  ? t('toast.pixelsRecovered', { w: single.width, h: single.height, scale: recoveredScale })
                  : t('toast.imageAsFile', { w: single.width, h: single.height }),
                f,
              );
            } else addFrames(frameList, cellWidth, cellHeight);
            resolve();
          },
          onSingleImage: () => {
            singleImage();
            resolve();
          },
        }),
      );
    },

    /**
     * Copies the selected layers whole (Cmd+C with no pixels selected, or in the Layers panel), also
     * to the system clipboard: another file or tab pastes them, other apps get an SVG or a PNG. `cut`
     * deletes them.
     */
    copyLayers(cut = false) {
      const f = cut ? editor.cutLayers() : editor.copyLayers();
      if (!f) return false;
      const n = f.layers.length;
      if (cut) toast(n > 1 ? t('toast.layersCut', { count: n }) : t('toast.layerCut'));
      else toast(n > 1 ? t('toast.layersCopied', { count: n }) : t('toast.layerCopied'));
      const d = doc();
      const copied = { ...d, width: f.width, height: f.height, layers: f.layers, groups: f.groups };
      const pixels = flatten(copied, { includeBackground: false });
      const geometry = renderGeometry(f.width, f.height, d.render.pixelSize, d.render.gap);
      // Not awaited: the browser may refuse (no focus, no permission); the copy here still works.
      void copyHtmlAndPng(
        layerClipHtml(f),
        canvasToBlob(renderToCanvas(pixels, f.width, f.height, geometry, 0)),
        toLayeredSvg(copied, geometry),
      );
      return true;
    },

    /**
     * Paste event: layers copied in Baipix (this file, another one, another tab) come back whole;
     * images from the system clipboard go on a new layer; otherwise the internal clipboard.
     */
    /**
     * Copies (or cuts) the selected pixels, and puts them on the system clipboard too, as a picture
     * with their id: a paste here then takes them, not what was on the clipboard before (a
     * screenshot, layers copied earlier), and other apps get the picture, as an SVG or a PNG.
     */
    copyPixels(cut = false) {
      if (!(cut ? editor.cut() : editor.copy())) return false;
      toast(t(cut ? 'toast.cut' : 'toast.selectionCopied'));
      const copied = editor.copiedPixels();
      if (!copied) return true;
      const { block, id } = copied;
      const d = doc();
      const geometry = renderGeometry(block.width, block.height, d.render.pixelSize, d.render.gap);
      // Not awaited: the browser may refuse (no focus, no permission); the copy here still works.
      void copyHtmlAndPng(
        pixelClipHtml(id),
        canvasToBlob(renderToCanvas(block.pixels, block.width, block.height, geometry, 0)),
        toSvg(block.pixels, block.width, block.height, geometry),
      );
      return true;
    },

    async pasteFromClipboard(files: File[], html = '') {
      // Pixels copied here last: the system clipboard holds their picture too, but they paste exact.
      const pixels = html ? pixelClipIdFromHtml(html) : null;
      if (pixels && editor.isCopiedPixels(pixels)) {
        editor.paste();
        return true;
      }
      const layers = html ? layerClipFromHtml(html) : null;
      if (layers && !editor.isOlderCopy(layers)) return editor.pasteLayers(layers);
      const image = files.find((f) => f.type.startsWith('image/'));
      if (image) {
        try {
          const d = doc();
          editor.paste(imageToBlock(await loadImage(image), d.width, d.height), t('default.pastedImage'));
          toast(t('toast.imagePasted'), asReferenceAction(image, removePastedLayer()));
        } catch {
          toast(t('toast.unreadableImage'));
        }
        return true;
      }
      if (editor.hasClipboard()) {
        editor.paste();
        return true;
      }
      return false;
    },

    // No confirmation: deleting is instant, and the toast offers to bring it back.
    /**
     * Deleting the last file goes back to the empty home screen. Undo brings the file back and stays
     * on the files screen, where it was deleted from: it doesn't open it.
     */
    deleteFile(id: string, name: string) {
      const last = editor.getState().files.length === 1;
      if (!editor.deleteFile(id)) return;
      if (!last) return toast(t('toast.deleted', { name }), undoDelete());
      showEmptyHome(editor);
      toast(t('toast.deleted', { name }), {
        label: t('common.undo'),
        run: () => editor.restoreDeleted() && dropStarter(editor),
      });
    },

    /** Moves the selected Drawings to Trash as one batch and offers one Undo for the whole batch. */
    deleteFiles(ids: string[]) {
      const files = editor.getState().files;
      const deletesLastFiles = files.length === ids.length;
      const singleFile = ids.length === 1 ? files.find((file) => file.id === ids[0]) : undefined;

      const count = editor.deleteFiles(ids);

      if (count === 0) {
        return;
      }

      const message =
        count === 1 && singleFile
          ? t('toast.deleted', { name: singleFile.name })
          : t('toast.filesDeleted', { count });

      if (!deletesLastFiles) {
        return toast(message, undoDelete());
      }

      showEmptyHome(editor);

      toast(message, {
        label: t('common.undo'),
        run: () => editor.restoreDeleted() && dropStarter(editor),
      });
    },

    /** Deletes the active board, with an Undo toast; a file keeps at least one. */
    deleteBoard() {
      const { doc } = editor.getState();
      if (!editor.deleteBoard(doc.id)) return;
      toast(t('board.deleted', { name: doc.name }), undoDelete());
    },

    /** Deletes the boards selected as boards (the Delete key), with an Undo toast. */
    deleteSelectedBoards() {
      const { selectedBoards, boards } = editor.getState();
      const names = boards.filter((b) => selectedBoards.includes(b.id)).map((b) => b.name);
      const count = editor.deleteBoards(selectedBoards);
      if (!count) return;
      toast(
        count === 1 ? t('board.deleted', { name: names[0] }) : t('board.deletedMany', { count }),
        undoDelete(),
      );
    },

    /** Deletes the selected layers (or the active one), with an Undo toast. */
    deleteLayers() {
      const group = editor.getState().selectedGroup;
      const name = group
        ? doc().groups?.find((g) => g.id === group)?.name
        : doc().layers[doc().activeLayer].name;
      const count = editor.deleteLayers();
      if (count === 1 || (group && count)) toast(t('toast.deleted', { name: name ?? '' }), undoDelete());
      else if (count > 1) toast(t('toast.layersDeleted', { count }), undoDelete());
    },

    hasTransparentBackground: () => !alpha(doc().background),

    /** Removes the reference image, with an Undo in the toast (it isn't in the history). */
    removeReference() {
      const reference = doc().reference;
      if (!reference) return;
      const docId = doc().id;
      editor.setReference(null);
      toast(t('toast.referenceRemoved'), {
        label: t('common.undo'),
        run: () => {
          editor.switchBoard(docId);
          editor.setReference(reference);
        },
      });
    },

    /** Puts an image (picked, or given) under the drawing, fitted to the canvas. */
    async addReference(file?: File | null) {
      const f = file ?? (await pickFile('image/*'));
      if (!f) return;
      try {
        const d = doc();
        editor.setReference(await referenceFromFile(f, d.width, d.height));
        toast(t('toast.referenceAdded'));
      } catch {
        toast(t('toast.unreadableImage'));
      }
    },

    /**
     * Home screen import: a .baipix file or an image, always as a new file.
     * Resolves true when a file was added.
     */
    async openFile(file?: File | null): Promise<boolean> {
      const f = file ?? (await pickFile(`${FILE_EXTENSION},application/json,.ase,.aseprite,.piskel,.psd,image/*`));
      if (!f) return false;

      if (isAsepriteFile(f)) {
        return openAsepriteFile(f);
      }

      if (isPiskelFile(f)) {
        return openPiskelFile(f);
      }

      if (isPsdFile(f)) {
        return openPsdFile(f);
      }

      const before = editor.getState().files.length;
      if (f.name.endsWith(FILE_EXTENSION) || f.type === 'application/json') {
        try {
          editor.addDocuments(fileFromJson(await f.text()));
          toast(t('toast.opened', { name: f.name }));
        } catch {
          toast(t('toast.notBaipix'));
        }
      } else {
        await actions.importImage(f, true);
      }
      return editor.getState().files.length > before;
    },
  };
  return actions;
}

export type Actions = ReturnType<typeof createActions>;
