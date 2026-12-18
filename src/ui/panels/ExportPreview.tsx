import { useEffect, useMemo, useRef } from 'react';
import { alpha, toCss } from '../../engine/color';
import { flatten } from '../../engine/composite';
import { hasBackground } from '../../engine/document';
import { frameCount } from '../../engine/frames';
import { MAX_EXPORT_SIZE, renderGeometry } from '../../engine/export/svg';
import { frameSpriteSheet } from '../../engine/export/frames';
import { exportableLayers, layerSpriteSheet } from '../../engine/export/layers';
import { spriteSheetGrid, spriteSheetOutputSize } from '../../engine/export/spriteSheet';
import { useT } from '../../i18n';
import { pixelsToCanvas } from '../../io/png';
import { useEditor, useEditorState } from '../EditorContext';
import { checkerPattern, readTheme } from '../render/theme';
import { uiStore } from '../uiStore';

/**
 * Live preview of the exported image: pixel size, gap, background and "active layer only" as they
 * will be in the file, scaled to fit. Drawn at preview size, never at the (possibly huge) real size.
 */
export function ExportPreview() {
  const t = useT();
  const editor = useEditor();
  const ref = useRef<HTMLCanvasElement>(null);
  const doc = useEditorState((s) => s.doc);
  const revision = useEditorState((s) => s.revision);
  const format = uiStore.use((s) => s.exportFormat);
  const activeLayerOnly = uiStore.use((s) => s.exportActiveLayer);
  const includeBackground = uiStore.use((s) => s.exportBackground);
  const columns = uiStore.use((s) => s.exportSheetColumns);
  const spacing = uiStore.use((s) => s.exportSheetSpacing);
  const padding = uiStore.use((s) => s.exportSheetPadding);
  const powerOfTwo = uiStore.use((s) => s.exportSheetPowerOfTwo);

  const allBoards = uiStore.use((s) => s.exportAllBoards);
  const boardCount = useEditorState((s) => s.boards.length);
  const everyBoard = allBoards && boardCount > 1;

  const onlyLayer = format !== 'layers' && activeLayerOnly && !(format === 'frames' && everyBoard);
  const withBackground = format !== 'layers' && includeBackground && !onlyLayer && hasBackground(doc);

  const layerSheetPreview = useMemo(() => {
    // The document may be mutated in place; revision invalidates this memo when pixels change.
    void revision;

    if (format !== 'layers') return null;

    const layers = exportableLayers(doc);
    if (!layers.length) return { status: 'empty' as const };

    const { width, height } = spriteSheetGrid(layers.length, columns, doc.width, doc.height, {
      spacing,
      padding,
    });
    const geometry = renderGeometry(width, height, doc.render.pixelSize, doc.render.gap);

    const outputSize = spriteSheetOutputSize(geometry.width, geometry.height, powerOfTwo);
    if (outputSize.width > MAX_EXPORT_SIZE || outputSize.height > MAX_EXPORT_SIZE) {
      return { status: 'tooLarge' as const, width, height };
    }

    return { status: 'ready' as const, ...layerSpriteSheet(doc, layers, columns, { spacing, padding }) };
  }, [doc, format, revision, columns, spacing, padding, powerOfTwo]);

  const layerSheet = layerSheetPreview?.status === 'ready' ? layerSheetPreview : null;

  const frameSheetPreview = useMemo(() => {
    void revision;
    if (format !== 'frames') return null;

    const grid = spriteSheetGrid(frameCount(doc), columns, doc.width, doc.height, { spacing, padding });
    const geometry = renderGeometry(grid.width, grid.height, doc.render.pixelSize, doc.render.gap);

    const outputSize = spriteSheetOutputSize(geometry.width, geometry.height, powerOfTwo);
    if (outputSize.width > MAX_EXPORT_SIZE || outputSize.height > MAX_EXPORT_SIZE) {
      return { status: 'tooLarge' as const, width: grid.width, height: grid.height };
    }

    return {
      status: 'ready' as const,
      ...frameSpriteSheet(doc, columns, {
        spacing,
        padding,
        includeBackground: withBackground,
        ...(onlyLayer && { onlyLayer: doc.layers[doc.activeLayer] }),
      }),
    };
  }, [doc, format, revision, columns, spacing, padding, powerOfTwo, withBackground, onlyLayer]);

  // Resolve both preview types only after their calculations are complete.
  const frameSheet = frameSheetPreview?.status === 'ready' ? frameSheetPreview : null;
  const spriteSheet = format === 'layers' ? layerSheet : format === 'frames' ? frameSheet : null;

  const previewWidth = spriteSheet ? spriteSheet.width : doc.width;
  const previewHeight = spriteSheet ? spriteSheet.height : doc.height;

  const g = renderGeometry(previewWidth, previewHeight, doc.render.pixelSize, doc.render.gap);
  const outputSize = spriteSheetOutputSize(g.width, g.height, !!spriteSheet && powerOfTwo);

  // "Active layer only" on an empty layer: an empty image, which looks like a broken preview.
  const active = doc.layers[doc.activeLayer];

  const emptyLayer = useMemo(() => {
    void revision;

    if (!onlyLayer || format === 'aseprite' || !active) return false;

    if (format === 'frames') {
      return !!frameSheet && !frameSheet.pixels.some((c) => alpha(c) > 0);
    }

    return !active.pixels.some((c) => alpha(c) > 0);
    // The document changes in place: its revision says when.
  }, [onlyLayer, format, active, frameSheet, revision]);

  useEffect(() => {
    let frame = 0;
    const draw = () => {
      frame = 0;
      const canvas = ref.current;
      if (!canvas) return;
      const r = canvas.getBoundingClientRect();
      if (!r.width) return;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
      const ctx = canvas.getContext('2d')!;
      const theme = readTheme();
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = theme.canvas;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const { doc } = editor.getLive();
      const ui = uiStore.get();
      const sheet = spriteSheet;
      const previewWidth = sheet ? sheet.width : doc.width;
      const previewHeight = sheet ? sheet.height : doc.height;
      const geometry = renderGeometry(previewWidth, previewHeight, doc.render.pixelSize, doc.render.gap);
      const size = spriteSheetOutputSize(geometry.width, geometry.height, !!sheet && powerOfTwo);
      const pad = Math.round(12 * dpr);
      let f = Math.min((canvas.width - pad * 2) / size.width, (canvas.height - pad * 2) / size.height);
      if (f >= 1) f = Math.floor(f); // whole steps keep small images crisp
      const w = Math.max(1, Math.round(size.width * f));
      const h = Math.max(1, Math.round(size.height * f));
      const x = Math.round((canvas.width - w) / 2);
      const y = Math.round((canvas.height - h) / 2);

      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = checkerPattern(ctx, Math.max(3, Math.round(5 * dpr)), theme.checkA, theme.checkB);
      ctx.fillRect(0, 0, w, h);
      ctx.restore();

      const onlyLayer = format !== 'layers' && ui.exportActiveLayer && !(format === 'frames' && everyBoard);
      const withBackground = format !== 'layers' && ui.exportBackground && !onlyLayer && hasBackground(doc);

      if (withBackground) {
        ctx.fillStyle = toCss(doc.background);
        if (format === 'frames' && frameSheet && (spacing || padding || powerOfTwo)) {
          const stride = geometry.pixelSize + geometry.gap;
          const cellWidth = doc.width * stride - geometry.gap;
          const cellHeight = doc.height * stride - geometry.gap;
          for (let i = 0; i < frameSheet.durations.length; i++) {
            const left = (padding + (i % frameSheet.columns) * (doc.width + spacing)) * stride;
            const top = (padding + Math.floor(i / frameSheet.columns) * (doc.height + spacing)) * stride;
            ctx.fillRect(x + left * f, y + top * f, cellWidth * f, cellHeight * f);
          }
        } else {
          ctx.fillRect(x, y, w, h);
        }
      }
      // With the background, the layers go over it, as on the canvas and in the PNG: blend modes
      // mix with it.
      const pixels =
        sheet?.pixels ??
        (format === 'layers' || format === 'frames'
          ? new Uint32Array(previewWidth * previewHeight)
          : flatten(
              doc,
              onlyLayer
                ? { onlyLayer: doc.layers[doc.activeLayer] }
                : { includeBackground: withBackground, skipGuides: true },
            ));

      const step = (geometry.pixelSize + geometry.gap) * f;
      if (geometry.gap > 0 && step >= 3) {
        const size = Math.max(1, geometry.pixelSize * f);
        for (let py = 0; py < previewHeight; py++)
          for (let px = 0; px < previewWidth; px++) {
            const c = pixels[py * previewWidth + px];
            if (!alpha(c)) continue;
            ctx.fillStyle = toCss(c);
            ctx.fillRect(
              x + Math.round(px * step),
              y + Math.round(py * step),
              Math.ceil(size),
              Math.ceil(size),
            );
          }
      } else {
        ctx.drawImage(
          pixelsToCanvas(pixels, previewWidth, previewHeight),
          x,
          y,
          Math.max(1, Math.round(geometry.width * f)),
          Math.max(1, Math.round(geometry.height * f)),
        );
      }
      // Outline of the image, so a transparent export still shows its extent.
      ctx.strokeStyle = theme.frame;
      ctx.lineWidth = 1;
      ctx.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
    };
    const request = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    request();
    const offs = [editor.onPixels(request), editor.subscribe(request), uiStore.subscribe(request)];
    const ro = new ResizeObserver(request);
    if (ref.current) ro.observe(ref.current);
    const media = matchMedia('(prefers-color-scheme: dark)');
    media.addEventListener('change', request);
    const mo = new MutationObserver(request);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => {
      offs.forEach((off) => off());
      ro.disconnect();
      media.removeEventListener('change', request);
      mo.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [editor, format, spriteSheet, frameSheet, everyBoard, spacing, padding, powerOfTwo]);

  return (
    <div className="export-preview-wrap">
      <div className="preview export-preview">
        <canvas ref={ref} role="img" aria-label={t('export.previewLabel')} />
      </div>
      <p className="export-size">
        {layerSheetPreview?.status === 'empty' ? (
          t('toast.noVisibleLayers')
        ) : emptyLayer ? (
          t('export.layerEmpty', { name: active.name })
        ) : layerSheetPreview?.status === 'tooLarge' || frameSheetPreview?.status === 'tooLarge' ? (
          t('toast.exportTooLarge', { size: MAX_EXPORT_SIZE })
        ) : (
          <>
            {t('export.info', { w: outputSize.width, h: outputSize.height })}{' '}
            {withBackground ? t('export.withBackground') : t('export.transparent')}
            {doc.render.gap > 0 && <> · {t('export.gap', { gap: doc.render.gap })}</>}
            {g.pixelSize !== doc.render.pixelSize && <> · {t('export.shrunk', { size: g.pixelSize })}</>}
          </>
        )}
      </p>
    </div>
  );
}
