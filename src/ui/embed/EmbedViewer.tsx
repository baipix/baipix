import { useEffect, useMemo, useRef, useState } from 'react';

import { flatten, flattenFrame } from '../../engine/composite';
import { isBoard, type PixelDoc } from '../../engine/document';
import { frameCount } from '../../engine/frames';

import { useT } from '../../i18n';

import {
  buildOpenInBaipixUrl,
  decodeSharePayload,
  extractSharePayload,
  parseEmbedOptions,
} from '../../io/shareLink';

import { fileFromJson } from '../../storage/fileFormat';
import { Icon } from '../components/Icon';
import { createFlattenedCanvas, drawDocArtwork, fitDocRect, type FlattenedArt } from '../render/drawPreview';
import { readTheme } from '../render/theme';

const CANVAS_PADDING_CSS = 24;
const OPEN_ICON_SIZE = 12;
const CONTROL_ICON_SIZE = 14;

type LoadState =
  { status: 'loading' } | { status: 'empty' } | { status: 'error' } | { status: 'ready'; docs: PixelDoc[] };

interface CachedFrame {
  doc: PixelDoc;
  frameIndex: number;
  art: FlattenedArt;
}

function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function clampBoardIndex(index: number, total: number): number {
  if (total <= 0) return 0;

  const maxIndex = total - 1;
  const clampedIndex = Math.min(Math.max(0, index), maxIndex);

  return clampedIndex;
}

/**
 * Minimal read-only viewer for shared Baipix links embedded in websites or Notion.
 * Leaves the #share= hash intact so reloads and the "Open in Baipix" link keep working.
 */
export function EmbedViewer() {
  const t = useT();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cacheRef = useRef<CachedFrame | null>(null);
  const options = useMemo(() => parseEmbedOptions(location.search), []);

  const [hash, setHash] = useState(() => location.hash);
  const [loadState, setLoadState] = useState<LoadState>({ status: 'loading' });
  const [boardIndex, setBoardIndex] = useState(options.boardIndex);
  const [frameIndex, setFrameIndex] = useState(0);
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());

  // Embed URL
  const openUrl = useMemo(() => {
    const current = new URL(location.href);
    current.hash = hash;
    return buildOpenInBaipixUrl(current.toString());
  }, [hash]);

  // Hash synchronization
  useEffect(() => {
    const handleHashChange = () => setHash(location.hash);
    window.addEventListener('hashchange', handleHashChange);

    return () => {
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, []);

  // Document loading
  useEffect(() => {
    let cancelled = false;
    const payload = extractSharePayload(hash);

    if (!payload) {
      setLoadState({ status: 'empty' });
      return;
    }

    setLoadState({ status: 'loading' });

    (async () => {
      try {
        const text = await decodeSharePayload(payload);
        const docs = fileFromJson(text).filter(isBoard);

        if (cancelled) return;

        if (!docs.length) {
          setLoadState({ status: 'empty' });
          return;
        }

        setBoardIndex(clampBoardIndex(options.boardIndex, docs.length));
        setFrameIndex(0);
        setLoadState({ status: 'ready', docs });
      } catch {
        if (!cancelled) setLoadState({ status: 'error' });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [hash, options.boardIndex]);

  const activeDoc =
    loadState.status === 'ready' ? loadState.docs[clampBoardIndex(boardIndex, loadState.docs.length)] : null;
  const totalFrames = activeDoc ? frameCount(activeDoc) : 0;
  const totalBoards = loadState.status === 'ready' ? loadState.docs.length : 0;
  const currentBoard = clampBoardIndex(boardIndex, totalBoards);
  const currentFrame = totalFrames > 0 ? frameIndex % totalFrames : 0;

  // Document title synchronization
  useEffect(() => {
    if (!activeDoc) return;

    const name = activeDoc.board?.fileName ?? activeDoc.name;
    document.title = t('embed.frameTitle', { name });
  }, [activeDoc, t]);

  // Frame playback
  useEffect(() => {
    if (!activeDoc || !playing || totalFrames < 2) return;

    const duration = activeDoc.frames?.[currentFrame]?.duration ?? 100;
    const timer = setTimeout(() => {
      setFrameIndex((current) => (current + 1) % totalFrames);
    }, duration);

    return () => clearTimeout(timer);
  }, [activeDoc, playing, totalFrames, currentFrame]);

  // Canvas rendering
  useEffect(() => {
    if (!activeDoc) return;

    let rafId = 0;

    const draw = () => {
      rafId = 0;

      const canvas = canvasRef.current;
      if (!canvas) return;

      const bounds = canvas.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;

      const dpr = window.devicePixelRatio || 1;

      canvas.width = Math.round(bounds.width * dpr);
      canvas.height = Math.round(bounds.height * dpr);

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const theme = readTheme();

      // Clear canvas
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = theme.canvas;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Update artwork cache if necessary
      const cache = cacheRef.current;
      const shouldUpdateCache = !cache || cache.doc !== activeDoc || cache.frameIndex !== currentFrame;

      if (shouldUpdateCache) {
        let pixels;

        if (totalFrames > 1) {
          pixels = flattenFrame(activeDoc, currentFrame, {
            includeBackground: false,
          });
        } else {
          pixels = flatten(activeDoc, {
            includeBackground: false,
          });
        }

        const image = createFlattenedCanvas(pixels, activeDoc.width, activeDoc.height);

        cacheRef.current = {
          doc: activeDoc,
          frameIndex: currentFrame,
          art: { pixels, image },
        };
      }

      // Calculate document bounds
      const padding = Math.round(CANVAS_PADDING_CSS * dpr * 2);
      const rect = fitDocRect(canvas.width, canvas.height, activeDoc.width, activeDoc.height, padding);

      // Render artwork
      const cachedArt = cacheRef.current;
      if (!cachedArt) return;

      drawDocArtwork(ctx, activeDoc, cachedArt.art, rect, dpr, theme);
    };

    const requestDraw = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(draw);
      }
    };

    // Initial render
    requestDraw();

    // Observe canvas size changes
    const resizeObserver = new ResizeObserver(requestDraw);

    if (canvasRef.current) {
      resizeObserver.observe(canvasRef.current);
    }

    // Observe system theme changes
    const media = matchMedia('(prefers-color-scheme: dark)');
    media.addEventListener('change', requestDraw);

    // Observe application theme changes
    const mutationObserver = new MutationObserver(requestDraw);

    mutationObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });

    // Cleanup
    return () => {
      resizeObserver.disconnect();
      media.removeEventListener('change', requestDraw);
      mutationObserver.disconnect();
      cancelAnimationFrame(rafId);
    };
  }, [activeDoc, currentFrame, totalFrames]);

  const togglePlayback = () => setPlaying((value) => !value);

  const stepBoard = (delta: 1 | -1) => {
    if (totalBoards < 2) return;

    setBoardIndex((current) => (current + delta + totalBoards) % totalBoards);
    setFrameIndex(0);
  };

  if (loadState.status === 'loading') {
    return <main className="embed-viewer" />;
  }

  if (loadState.status === 'empty' || loadState.status === 'error') {
    const message = loadState.status === 'empty' ? t('embed.empty') : t('embed.invalid');

    return (
      <main className="embed-viewer">
        <div className="embed-status" role="alert">
          <p>{message}</p>
          <a className="embed-open" href={openUrl} target="_blank" rel="noopener noreferrer">
            <Icon name="logo" size={OPEN_ICON_SIZE} />
            <span>{t('embed.openInBaipix')}</span>
            <Icon name="external" size={OPEN_ICON_SIZE} />
          </a>
        </div>
      </main>
    );
  }

  const showControls = totalFrames > 1 || totalBoards > 1;
  const playLabel = playing ? t('embed.pause') : t('embed.play');
  const boardLabel = t('embed.board', { current: currentBoard + 1, total: totalBoards });

  return (
    <main className="embed-viewer">
      <canvas ref={canvasRef} className="embed-canvas" aria-label={activeDoc?.name} />

      {showControls && (
        <div className="embed-controls">
          {totalFrames > 1 && (
            <button
              type="button"
              className="embed-control-button"
              onClick={togglePlayback}
              aria-label={playLabel}
              aria-pressed={playing}
              title={playLabel}
            >
              <Icon name={playing ? 'pause' : 'play'} size={CONTROL_ICON_SIZE} />
            </button>
          )}

          {totalBoards > 1 && (
            <>
              <button
                type="button"
                className="embed-control-button"
                onClick={() => stepBoard(-1)}
                aria-label={t('embed.previousBoard')}
                title={t('embed.previousBoard')}
              >
                <Icon name="chevronLeft" size={CONTROL_ICON_SIZE} />
              </button>

              <span className="embed-board-count" aria-label={boardLabel}>
                {currentBoard + 1} / {totalBoards}
              </span>

              <button
                type="button"
                className="embed-control-button"
                onClick={() => stepBoard(1)}
                aria-label={t('embed.nextBoard')}
                title={t('embed.nextBoard')}
              >
                <Icon name="chevronRight" size={CONTROL_ICON_SIZE} />
              </button>
            </>
          )}
        </div>
      )}

      <a className="embed-open" href={openUrl} target="_blank" rel="noopener noreferrer">
        <Icon name="logo" size={OPEN_ICON_SIZE} />
        <span>{t('embed.openInBaipix')}</span>
        <Icon name="external" size={OPEN_ICON_SIZE} />
      </a>
    </main>
  );
}
