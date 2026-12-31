import { useEffect, useReducer, useRef, useState } from 'react';
import { normalizeAngle } from '../../engine/light';

/** Which sides of a board a drag pulls (two for a corner). */
type BoardSides = { left: boolean; right: boolean; top: boolean; bottom: boolean };
import { pack, toHex } from '../../engine/color';
import { flatten, flattenFrame } from '../../engine/composite';
import { frameCount, onionFrames, onionGhostLayers, stillUnder } from '../../engine/frames';
import type { Point, Rect } from '../../engine/math';
import { pixelBounds } from '../../engine/region';
import { SKEW_SLOPES, slopeName, type SkewAxis } from '../../engine/skew';
import { clipSelection, type Selection } from '../../engine/selection';
import { findGroup, isShown } from '../../engine/groups';
import { hasBackground, isBoard, isEmptyBoard, type Layer, type PixelDoc } from '../../engine/document';
import { gridInk } from '../render/grid';
import { TOOLS, type ToolId } from '../../engine/tools';
import { t as translate, useT } from '../../i18n';
import { useActions } from '../ActionsContext';
import { useEditor, useEditorState } from '../EditorContext';
import { keyState } from '../keyState';
import {
  AXIS_GRIP,
  axisPositions,
  drawScene,
  LABEL,
  LIGHT_SUN_RADIUS,
  lightSunAt,
  labelRect,
  type BrushPreview,
  type SceneBoard,
  type SceneFloating,
  type SceneOnion,
  type SceneReference,
  drawRulers,
  guidePosition,
  RULER,
} from '../render/drawScene';
import { readTheme, type Theme } from '../render/theme';
import { BRUSH_TOOLS, SHAPE_IDS } from '../tools';
import { playbackStore } from '../playback';
import { hoverStore, toast, uiStore } from '../uiStore';
import { referenceColorAt } from '../referenceColors';
import { COMPONENT_MIME } from '../dragTypes';
import { viewport } from '../viewport';
import { openMenu } from './Menu';
import { groupMenuItems, layerMenuItems } from '../layerMenus';
import { createTouchGestures, type TouchPoint } from '../touchGestures';
import { createStylusInput } from '../stylusInput';
import { createStylusPanStart, type StylusPanStart } from '../stylusPan';

const DRAWING_TOOLS: ToolId[] = [
  'pencil',
  'lassoFill',
  'eraser',
  ...SHAPE_IDS,
  'bucket',
  'gradient',
  'shade',
  'lighten',
  'blur',
];

interface Pinch {
  distance: number;
  cx: number;
  cy: number;
  zoom: number;
  panX: number;
  panY: number;
}

/** The smallest rectangle around the pixels of several layers, or null when none has any. */
function unionBounds(layers: Layer[], width: number, height: number): Rect | null {
  let box: Rect | null = null;
  for (const l of layers) {
    const r = pixelBounds(l.pixels, width, height);
    if (!r) continue;
    if (!box) box = { ...r };
    else {
      const x = Math.min(box.x, r.x);
      const y = Math.min(box.y, r.y);
      box = { x, y, w: Math.max(box.x + box.w, r.x + r.w) - x, h: Math.max(box.y + box.h, r.y + r.h) - y };
    }
  }
  return box;
}

/** How far around the light's sun a press still takes it, in CSS pixels. */
const SUN_REACH = 6;

/** The onion skin's tints, half over the frames' own colors: red before, blue after. */
const ONION_TINT = { before: 'rgba(255, 59, 48, 0.5)', after: 'rgba(47, 128, 255, 0.5)' };

export function CanvasView() {
  const editor = useEditor();
  const actions = useActions();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const grayscale = uiStore.use((s) => s.grayscale);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [dropping, setDropping] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const renamingRef = useRef(false);
  const redrawRef = useRef(() => {});
  const [, follow] = useReducer((n: number) => n + 1, 0);
  const tool = useEditorState((s) => s.tool);
  const docId = useEditorState((s) => s.doc.id);
  const docName = useEditorState((s) => s.doc.name);
  const noBoard = useEditorState((s) => isEmptyBoard(s.doc));
  const t = useT();

  useEffect(() => {
    renamingRef.current = renaming;
    redrawRef.current();
    // Keep the field glued to the frame while zooming or panning.
    return renaming ? viewport.subscribe(follow) : undefined;
  }, [renaming]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const wrap = wrapRef.current!;
    const ctx = canvas.getContext('2d')!;
    const composite = document.createElement('canvas');
    const cctx = composite.getContext('2d')!;
    // Grid line colors, one per art pixel (see render/grid.ts).
    const ink = document.createElement('canvas');
    const ictx = ink.getContext('2d')!;
    // With the onion skin, the still layers at the bottom (a sky, the ground), painted under it.
    const stillCanvas = document.createElement('canvas');
    const uctx = stillCanvas.getContext('2d')!;
    let underCount = 0;
    let underPixels: Uint32Array | null = null;
    let theme: Theme = readTheme();
    let hover: { x: number; y: number } | null = null;
    let compositeDirty = true;
    /** `composite` leaves the background out (see updateComposite). */
    let backgroundApart = false;
    let onionShown = false;
    let frame = 0;
    const motionMedia = matchMedia('(prefers-reduced-motion: reduce)');
    let reduceMotion = motionMedia.matches;
    let panStart: StylusPanStart | null = null;
    /** One or more boards moved by a name (or body with the Board tool), in file pixels. */
    let boardDrag: {
      id: string;
      items: Array<{ id: string; from: Point }>;
      start: Point;
      moved: boolean;
      copy: boolean;
    } | null = null;
    /** Prepares a board drag, bringing along every selected board when dragging one of them. */
    const startBoardDrag = (target: { id: string; x: number; y: number }, start: Point, copy: boolean) => {
      const { boards, selectedBoards } = editor.getState();

      // A copy drag always takes only the target board
      const hasMultipleSelected = selectedBoards.length > 1;
      const isTargetSelected = selectedBoards.includes(target.id);
      const isGroupDrag = !copy && hasMultipleSelected && isTargetSelected;

      const draggedBoards = isGroupDrag
        ? boards.filter(({ id, locked }) => selectedBoards.includes(id) && !locked)
        : [target];

      // Remember where each board was before the drag
      const items = draggedBoards.map(({ id, x, y }) => ({ id, from: { x, y } }));

      boardDrag = { id: target.id, items, start, moved: false, copy };
    };
    /** A board being drawn with the board tool, corner to corner in file pixels. */
    let boardDraft: { a: Point; b: Point } | null = null;
    /** The selected board being resized by its sides: where it was, and the sides pulled. */
    let boardResize: { from: Rect; sides: BoardSides; rect: Rect } | null = null;
    let pinch: Pinch | null = null;
    const pointers = new Map<number, { x: number; y: number; touch: boolean }>();
    const stylus = createStylusInput();
    const isStylusMode = () => uiStore.get().stylusMode === 'on';
    // Alt held: drawing tools pick colors, so the loupe shows (even before the pointer moves).
    let altHeld = false;
    // Dragging a symmetry axis by its grip.
    let axisDrag: 'x' | 'y' | null = null;
    /** The light's sun being dragged around the board, to turn the light. */
    let sunDrag = false;
    // Dragging a guide out of a ruler (index null) or an existing one (with the Move tool).
    let guideDrag: { axis: 'x' | 'y'; index: number | null; at: number } | null = null;
    let sprayTimer = 0;
    let activeStrokePointerId: number | null = null;
    // Adjusting the reference image: moving it, resizing it from a corner (the opposite one stays) or a side, or rotating it.
    let refDrag: {
      mode: 'move' | 'resize' | 'rotate';
      start: Point;
      rect: { x: number; y: number; w: number; h: number };
      rotation: number;
      anchor: Point;
      startAngle: number;
      /** The handle being dragged, as `handleAt` numbers them (0 to 3 corners, 4 to 7 sides). */
      handle?: number;
    } | null = null;
    const rectCenter = (r: Rect): Point => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
    const rotateAround = (p: Point, center: Point, rad: number): Point => {
      const c = Math.cos(rad);
      const s = Math.sin(rad);
      const dx = p.x - center.x;
      const dy = p.y - center.y;
      return { x: center.x + dx * c - dy * s, y: center.y + dx * s + dy * c };
    };
    const wrapAngle = (deg: number): number => {
      const d = ((((deg + 180) % 360) + 360) % 360) - 180;
      return d === -180 ? 180 : d;
    };
    const refImages = new Map<string, HTMLImageElement>();
    const refImage = (src: string): HTMLImageElement | null => {
      let img = refImages.get(src);
      if (!img) {
        img = new Image();
        img.onload = () => request();
        img.src = src;
        refImages.set(src, img);
      }
      return img.complete && img.naturalWidth ? img : null;
    };
    /** Pointer position in art pixels, not rounded. */
    const artPoint = (l: { x: number; y: number }): Point => ({
      x: (l.x * viewport.dpr - viewport.originX) / viewport.scale,
      y: (l.y * viewport.dpr - viewport.originY) / viewport.scale,
    });
    /** The reference the Move tool can take: visible and unlocked, with no selection in the way. */
    const movableReference = () => {
      const st = editor.getState();
      const r = st.doc.reference;
      return st.tool === 'move' && !st.selection && r?.visible && !r.locked ? r : null;
    };
    const insideReference = (r: Rect & { rotation?: number }, p: Point) => {
      const q = r.rotation ? rotateAround(p, rectCenter(r), (-r.rotation * Math.PI) / 180) : p;
      return q.x >= r.x && q.y >= r.y && q.x <= r.x + r.w && q.y <= r.y + r.h;
    };
    /**
     * Move tool on the reference: a corner/side of the selected reference resizes it, outside a
     * corner rotates it, and the reference itself is taken where no layer has a pixel (or anywhere
     * with Cmd/Ctrl once it's selected).
     */
    const beginRefDrag = (l: { x: number; y: number }, keep: boolean): boolean => {
      const r = movableReference();
      if (!r) return false;
      const selected = editor.getState().referenceSelected;
      const p = artPoint(l);
      const rect = { x: r.x, y: r.y, w: r.w, h: r.h };
      const rotation = r.rotation ?? 0;
      // Selected: its handles resize it, the corners and the sides, like a layer's.
      const handle = selected ? handleAt(l) : null;
      if (handle) {
        const corners = cornersOf(rect);
        const anchor = handle.corner < 4 ? corners[3 - handle.corner] : p;
        refDrag = { mode: 'resize', start: p, rect, rotation, anchor, startAngle: 0, handle: handle.corner };
        return true;
      }
      if (selected && rotateZoneAt(l)) {
        const center = rectCenter(rect);
        refDrag = {
          mode: 'rotate',
          start: p,
          rect,
          rotation,
          anchor: center,
          startAngle: pointerAngle(center, l),
        };
        scaleNote = `${Math.round(rotation)}°`;
        request();
        return true;
      }
      if (!insideReference(r, p)) return false;
      if (keep ? !selected : editor.layerAt(viewport.toPixel(l.x, l.y)) >= 0) return false;
      editor.selectReference();
      refDrag = { mode: 'move', start: p, rect, rotation, anchor: p, startAngle: 0 };
      return true;
    };
    const dragRef = (l: { x: number; y: number }, final: boolean, shift = false) => {
      if (!refDrag) return;
      const p = artPoint(l);
      const { rect, anchor, rotation } = refDrag;
      if (refDrag.mode === 'move') {
        editor.updateReference(
          { x: rect.x + p.x - refDrag.start.x, y: rect.y + p.y - refDrag.start.y },
          final,
        );
        return;
      }
      if (refDrag.mode === 'rotate') {
        const raw = rotation + ((pointerAngle(anchor, l) - refDrag.startAngle) * 180) / Math.PI;
        const deg = wrapAngle(shift ? Math.round(raw / 15) * 15 : Math.round(raw));
        scaleNote = `${deg}°`;
        editor.updateReference({ rotation: deg }, final);
        return;
      }
      const origCenter = rectCenter(rect);
      const rad = (rotation * Math.PI) / 180;
      const q = rotation ? rotateAround(p, origCenter, -rad) : p;
      const finish = (next: { x: number; y: number; w: number; h: number }) => {
        if (!rotation) {
          editor.updateReference(next, final);
          return;
        }
        const nextCenter = rotateAround(rectCenter(next), origCenter, rad);
        editor.updateReference(
          { x: nextCenter.x - next.w / 2, y: nextCenter.y - next.h / 2, w: next.w, h: next.h },
          final,
        );
      };
      // A side stretches it one way, from the opposite side.
      const side = refDrag.handle ?? 0;
      if (side >= 4) {
        const right = rect.x + rect.w;
        const bottom = rect.y + rect.h;
        const next =
          side === 4
            ? { ...rect, y: Math.min(q.y, bottom - 1), h: Math.max(1, bottom - q.y) }
            : side === 6
              ? { ...rect, h: Math.max(1, q.y - rect.y) }
              : side === 5
                ? { ...rect, w: Math.max(1, q.x - rect.x) }
                : { ...rect, x: Math.min(q.x, right - 1), w: Math.max(1, right - q.x) };
        finish(next);
        return;
      }
      // A corner keeps the proportions: the larger of the two drag distances wins.
      const ratio = rect.w / rect.h;
      const w = Math.max(1, Math.abs(q.x - anchor.x), Math.abs(q.y - anchor.y) * ratio);
      const h = w / ratio;
      finish({
        x: q.x < anchor.x ? anchor.x - w : anchor.x,
        y: q.y < anchor.y ? anchor.y - h : anchor.y,
        w,
        h,
      });
    };

    /** The board's light, when its sun is shown and under the pointer. */
    const onSun = (l: { x: number; y: number }): boolean => {
      const { doc } = editor.getState();
      if (!doc.light?.direction || !isBoard(doc)) return false;
      const cam = camera();
      const sun = lightSunAt(
        doc.light.angle,
        cam.originX,
        cam.originY,
        doc.width * cam.scale,
        doc.height * cam.scale,
        cam.dpr,
      );
      return (
        Math.hypot(l.x * cam.dpr - sun.x, l.y * cam.dpr - sun.y) <= (LIGHT_SUN_RADIUS + SUN_REACH) * cam.dpr
      );
    };
    /** Turns the light toward the pointer, seen from the board's middle. */
    const dragSun = (l: { x: number; y: number }, final: boolean) => {
      const { doc } = editor.getState();
      if (!doc.light) return;
      const cam = camera();
      const cx = cam.originX + (doc.width * cam.scale) / 2;
      const cy = cam.originY + (doc.height * cam.scale) / 2;
      const angle = normalizeAngle((Math.atan2(cy - l.y * cam.dpr, l.x * cam.dpr - cx) * 180) / Math.PI);
      editor.setLight({ ...doc.light, angle }, final);
    };

    /** The symmetry axis whose grip (the part outside the canvas) is under the pointer, if any. */
    const axisAt = (l: { x: number; y: number }): 'x' | 'y' | null => {
      const { doc, view } = editor.getState();
      const cam = camera();
      const { x: ax, y: ay } = axisPositions(doc, cam);
      const px = l.x * cam.dpr;
      const py = l.y * cam.dpr;
      const reach = AXIS_GRIP * cam.dpr;
      const near = 6 * cam.dpr;
      const right = cam.originX + doc.width * cam.scale - cam.gap;
      const bottom = cam.originY + doc.height * cam.scale - cam.gap;
      const outsideY =
        (py >= cam.originY - reach && py < cam.originY) || (py > bottom && py <= bottom + reach);
      const outsideX = (px >= cam.originX - reach && px < cam.originX) || (px > right && px <= right + reach);
      if (view.mirrorX && Math.abs(px - ax) <= near && outsideY) return 'x';
      if (view.mirrorY && Math.abs(py - ay) <= near && outsideX) return 'y';
      return null;
    };
    /** With rulers shown: the ruler under the pointer, by the guides it makes (left: x, top: y). */
    const rulerAt = (l: { x: number; y: number }): 'x' | 'y' | null => {
      if (!editor.getState().view.rulers) return null;
      if (l.y <= RULER && l.x > RULER) return 'y';
      if (l.x <= RULER && l.y > RULER) return 'x';
      return null;
    };
    /** The guide under the pointer, with the Move tool (the one that moves things). */
    const guideAt = (l: { x: number; y: number }): { axis: 'x' | 'y'; index: number } | null => {
      const { doc, view, tool } = editor.getState();
      if (!view.rulers || tool !== 'move' || !doc.guides) return null;
      const cam = camera();
      const near = 4 * cam.dpr;
      const ix = doc.guides.x.findIndex(
        (g) => Math.abs(guidePosition(g, cam.originX, cam) - l.x * cam.dpr) <= near,
      );
      if (ix >= 0) return { axis: 'x', index: ix };
      const iy = doc.guides.y.findIndex(
        (g) => Math.abs(guidePosition(g, cam.originY, cam) - l.y * cam.dpr) <= near,
      );
      return iy >= 0 ? { axis: 'y', index: iy } : null;
    };
    /** The pixel edge nearest the pointer, along `axis`. */
    const edgeAt = (axis: 'x' | 'y', l: { x: number; y: number }) => {
      const cam = camera();
      const at = axis === 'x' ? l.x * cam.dpr - cam.originX : l.y * cam.dpr - cam.originY;
      return Math.round((at + cam.gap / 2) / cam.scale);
    };

    const dragAxis = (l: { x: number; y: number }) => {
      const cam = camera();
      if (axisDrag === 'x')
        editor.setMirrorAxis('x', (l.x * cam.dpr - cam.originX + cam.gap / 2) / cam.scale);
      if (axisDrag === 'y')
        editor.setMirrorAxis('y', (l.y * cam.dpr - cam.originY + cam.gap / 2) / cam.scale);
    };

    const updateComposite = () => {
      const { doc } = editor.getLive();
      if (composite.width !== doc.width || composite.height !== doc.height) {
        composite.width = ink.width = doc.width;
        composite.height = ink.height = doc.height;
      }
      const pixels = flatten(doc);
      // A visible reference, or the onion skin, sits between the background and the layers: the
      // renderer paints the background itself, under them.
      backgroundApart = !!doc.reference?.visible || onionShown;
      // The onion skin also goes over the still layers at the bottom: they're painted apart, under it.
      const k = onionShown ? underCount : 0;
      const only = (keep: (i: number) => boolean): PixelDoc => ({
        ...doc,
        layers: doc.layers.map((l, i) => (keep(i) ? l : { ...l, visible: false })),
      });
      underPixels = k
        ? flatten(
            only((i) => i < k),
            { includeBackground: false },
          )
        : null;
      if (underPixels) {
        stillCanvas.width = doc.width;
        stillCanvas.height = doc.height;
        const image = uctx.createImageData(doc.width, doc.height);
        new Uint32Array(image.data.buffer).set(underPixels);
        uctx.putImageData(image, 0, 0);
      }
      const layers = k
        ? flatten(
            only((i) => i >= k),
            { includeBackground: false },
          )
        : backgroundApart
          ? flatten(doc, { includeBackground: false })
          : pixels;
      const image = cctx.createImageData(doc.width, doc.height);
      new Uint32Array(image.data.buffer).set(layers);
      cctx.putImageData(image, 0, 0);
      const lines = ictx.createImageData(doc.width, doc.height);
      new Uint32Array(lines.data.buffer).set(gridInk(pixels, theme.checkA));
      ictx.putImageData(lines, 0, 0);
      compositeDirty = false;
    };

    // The file's other boards, each flattened once per change (they only change while active).
    const boardImages = new Map<string, { key: string; canvas: HTMLCanvasElement }>();
    const boardImage = (doc: PixelDoc): HTMLCanvasElement => {
      const key = `${doc.updatedAt ?? 0}:${doc.width}x${doc.height}:${doc.layers.length}`;
      const known = boardImages.get(doc.id);
      if (known?.key === key) return known.canvas;
      const c = known?.canvas ?? document.createElement('canvas');
      c.width = doc.width;
      c.height = doc.height;
      const image = new ImageData(doc.width, doc.height);
      new Uint32Array(image.data.buffer).set(flatten(doc));
      c.getContext('2d')!.putImageData(image, 0, 0);
      boardImages.set(doc.id, { key, canvas: c });
      return c;
    };
    // The onion skin: the frames around the shown one, tinted, merged again only when the board
    // changes. Hidden while playing, and with the timeline, where it's turned on.
    let onionKey = '';
    let onionImages: SceneOnion[] = [];
    const onion = (): SceneOnion[] => {
      const { doc, revision } = editor.getState();
      const { onion: o, timeline } = uiStore.get();
      if (!o.on || !timeline || playbackStore.get().playing || frameCount(doc) < 2) {
        onionKey = '';
        return [];
      }
      const key = `${doc.id}:${revision}:${o.before}:${o.after}:${o.opacity}:${!!o.loop}:${!!o.activeLayerOnly}:${o.tint !== false}`;
      if (key === onionKey) return onionImages;
      onionKey = key;
      // The still layers at the bottom go under the onion skin, so they're left out of its frames;
      // with "active layer only", the ghosts carry just the layers being drawn.
      const k = stillUnder(doc);
      if (k !== underCount) {
        underCount = k;
        compositeDirty = true;
      }
      const drawn = o.activeLayerOnly
        ? new Set(onionGhostLayers(doc, editor.getState().selectedLayers).map((l) => l.id))
        : null;
      const moving = {
        ...doc,
        layers: doc.layers.map((l, i) =>
          drawn ? (drawn.has(l.id) ? l : { ...l, visible: false }) : i < k ? { ...l, visible: false } : l,
        ),
      };
      onionImages = onionFrames(doc, o).map(({ frame, side, opacity }) => {
        const c = document.createElement('canvas');
        c.width = doc.width;
        c.height = doc.height;
        const cx = c.getContext('2d')!;
        const image = new ImageData(doc.width, doc.height);
        new Uint32Array(image.data.buffer).set(flattenFrame(moving, frame, { includeBackground: false }));
        cx.putImageData(image, 0, 0);
        if (o.tint !== false) {
          cx.globalCompositeOperation = 'source-atop';
          cx.fillStyle = ONION_TINT[side];
          cx.fillRect(0, 0, c.width, c.height);
        }
        return { image: c, opacity };
      });
      return onionImages;
    };
    /** What the layers being moved push off the board, one image per layer, cached by its pixels. */
    let floatingImages = new Map<Uint32Array, HTMLCanvasElement>();
    const floating = (): SceneFloating[] => {
      const { doc } = editor.getState();
      const layers = editor.movingLayers().filter((l) => l.outside && isShown(doc, l));
      const known = floatingImages;
      floatingImages = new Map();
      return layers.map((l) => {
        const o = l.outside!;
        let c = known.get(o.pixels);
        if (!c) {
          c = document.createElement('canvas');
          c.width = o.w;
          c.height = o.h;
          const image = new ImageData(o.w, o.h);
          new Uint32Array(image.data.buffer).set(o.pixels);
          c.getContext('2d')!.putImageData(image, 0, 0);
        }
        floatingImages.set(o.pixels, c);
        return { image: c, x: o.x, y: o.y, width: o.w, height: o.h, opacity: l.opacity };
      });
    };
    /** The other boards, relative to the active one. */
    const otherBoards = (): SceneBoard[] => {
      const { boards, doc } = editor.getState();
      const here = activePlace();
      const docs = editor.getDocuments();
      return boards
        .filter((b) => b.id !== doc.id)
        .map((b) => ({
          id: b.id,
          x: b.x - here.x,
          y: b.y - here.y,
          width: b.width,
          height: b.height,
          image: boardImage(docs.find((d) => d.id === b.id)!),
          label: b.name,
          locked: b.locked,
        }));
    };
    /** The file's layers outside its boards when they aren't the active ones, relative to the active board. */
    const freeLayers = (): SceneFloating | null => {
      const free = editor.freeZone();
      const { doc } = editor.getState();
      if (!free || free === doc || !free.board) return null;
      const here = activePlace();
      return {
        image: boardImage(free),
        x: free.board.x - here.x,
        y: free.board.y - here.y,
        width: free.width,
        height: free.height,
        opacity: 1,
      };
    };
    /** Whether a free layer (not the active ones) shows a pixel at an art point relative to the active board. */
    const onFreeLayer = (p: Point): boolean => {
      const free = editor.freeZone();
      const f = freeLayers();
      if (!free || !f) return false;
      const [x, y] = [p.x - f.x, p.y - f.y];
      if (x < 0 || y < 0 || x >= free.width || y >= free.height) return false;
      const i = y * free.width + x;
      return free.layers.some((l) => isShown(free, l) && l.opacity > 0 && l.pixels[i] >>> 24 !== 0);
    };
    /** The other board under an art point relative to the active board (its name included), if any. */
    const boardAt = (p: Point): SceneBoard | null => {
      const labelRows = Math.ceil(((LABEL.size + LABEL.gap + 4) * viewport.dpr) / viewport.scale);
      return (
        otherBoards().find(
          (b) =>
            !b.locked && p.x >= b.x && p.x < b.x + b.width && p.y >= b.y - labelRows && p.y < b.y + b.height,
        ) ?? null
      );
    };

    const sceneReference = (doc: PixelDoc): SceneReference | null => {
      const r = doc.reference;
      if (!r?.visible) return null;
      const image = refImage(r.src);
      if (!image) return null;
      return {
        image,
        rect: r,
        rotation: r.rotation,
        opacity: r.opacity,
        selected: editor.getState().referenceSelected,
      };
    };

    const draw = (now = performance.now()) => {
      frame = 0;
      const onionLayers = onion();
      if (onionLayers.length > 0 !== onionShown) {
        onionShown = !onionShown;
        compositeDirty = true;
      }
      if (compositeDirty) updateComposite();
      const live = editor.getLive();
      const state = editor.getState();
      const tool = state.tool;
      // Picking a color: the eyedropper, or Alt held with a drawing tool. Shows the loupe, not the brush.
      const picking =
        tool === 'picker' || live.stroking === 'picker' || (altHeld && DRAWING_TOOLS.includes(tool));
      let brush: BrushPreview | null = null;
      // Drawing with the stabilizer: the brush shows on the pixel being painted, not the pointer's.
      const string = live.stroking ? editor.stabilizerString() : null;
      const brushAt = string?.at ?? hover;
      const shapeInProgress = live.stroking !== null && SHAPE_IDS.includes(live.stroking);
      if (
        hover &&
        !panStart &&
        !pinch &&
        !keyState.space &&
        BRUSH_TOOLS.includes(tool) &&
        !shapeInProgress &&
        !picking
      ) {
        const paints = !['eraser', 'shade', 'lighten', 'blur'].includes(tool);
        brush =
          tool === 'spray' || tool === 'liquify'
            ? {
                at: brushAt!,
                size: 1,
                color: null,
                circle: tool === 'spray' ? state.options.spraySize : state.options.liquifySize,
              }
            : tool === 'jumble'
              ? { at: brushAt!, size: state.options.jumbleSize, color: null }
              : {
                  at: brushAt!,
                  size: state.options.size,
                  color: paints ? state.primary : null,
                  round: state.options.roundTip,
                  // A custom brush shows its pixels: its own colors, or the primary as a stencil.
                  ...((tool === 'pencil' || tool === 'lassoFill') &&
                    state.options.customBrush && {
                      block: editor.brushPixels(state.options.customBrush) ?? undefined,
                      color: state.options.brushOwnColors ? null : state.primary,
                    }),
                };
      }
      const { doc } = live;
      let loupe = null;
      if (
        picking &&
        hover &&
        !panStart &&
        !pinch &&
        hover.x >= 0 &&
        hover.y >= 0 &&
        hover.x < doc.width &&
        hover.y < doc.height
      ) {
        const color = hoverStore.get().color;
        loupe = {
          at: hover,
          color,
          text: color ? toHex(color).slice(1).toUpperCase() : translate('coordinates.transparent'),
        };
      }
      drawScene(
        ctx,
        canvas.width,
        canvas.height,
        {
          doc: live.doc,
          composite,
          onion: onionLayers,
          onionUnder: onionLayers.length && underPixels ? stillCanvas : undefined,
          gridInk: ink,
          reference: sceneReference(live.doc),
          view: live.view,
          selection: live.selection,
          selectionDashOffset: reduceMotion ? 0 : (now / 80) % 8,
          brush,
          stabilizer: string,
          moveTarget: editor.isStroking ? null : moveTargetAt(hover, lastMods),
          layerBox: activeLayerBox(),
          sizeNote: scaleNote,
          loupe,
          label: renamingRef.current ? '' : live.doc.name,
          boards: otherBoards(),
          boardResizing: !!boardResize,
          boardDraft: boardResize
            ? relative(boardResize.rect)
            : boardDraft && relative(draftRect(boardDraft)),
          selectedBoards: selectedBoardRects(),
          floating: floating(),
          free: freeLayers(),
          marquee: editor.marqueeRect(),
        },
        camera(),
        theme,
      );
      if (live.view.rulers) {
        const guides = { x: [...(live.doc.guides?.x ?? [])], y: [...(live.doc.guides?.y ?? [])] };
        if (guideDrag) {
          const list = guides[guideDrag.axis];
          if (guideDrag.index === null) list.push(guideDrag.at);
          else list[guideDrag.index] = guideDrag.at;
        }
        drawRulers(
          ctx,
          canvas.width,
          canvas.height,
          live.doc,
          {
            guides,
            active: guideDrag && { axis: guideDrag.axis, at: guideDrag.at },
            // What's selected: the layer framed by the Move tool, else the pixel selection.
            extent: activeLayerBox() ?? selectionBox(live),
          },
          camera(),
          theme,
        );
      }
      if (live.selection && !reduceMotion) frame = requestAnimationFrame(draw);
    };

    const camera = () => ({
      dpr: viewport.dpr,
      scale: viewport.scale,
      gap: viewport.gap,
      originX: viewport.originX,
      originY: viewport.originY,
    });
    /** The active board's place in its file (0, 0 for a file of one board). */
    const activePlace = (): Point => {
      const { doc } = editor.getState();
      return { x: doc.board?.x ?? 0, y: doc.board?.y ?? 0 };
    };
    /** A point on the canvas in the file's pixels: the camera keeps them still, whichever board is active. */
    const filePoint = (l: { x: number; y: number }): Point => {
      const p = viewport.toPixel(l.x, l.y);
      const at = activePlace();
      return { x: p.x + at.x, y: p.y + at.y };
    };
    /** The rectangle a board drawn corner to corner covers, both corners included. */
    const draftRect = ({ a, b }: { a: Point; b: Point }): Rect => ({
      x: Math.min(a.x, b.x),
      y: Math.min(a.y, b.y),
      w: Math.abs(b.x - a.x) + 1,
      h: Math.abs(b.y - a.y) + 1,
    });
    /** The boards selected as boards, relative to the active one, for their blue frames. */
    const selectedBoardRects = (): Rect[] => {
      const { boards, selectedBoards } = editor.getState();
      const at = activePlace();
      return boards
        .filter((b) => selectedBoards.includes(b.id))
        .map((b) => ({ x: b.x - at.x, y: b.y - at.y, w: b.width, h: b.height }));
    };
    /** A rectangle in file pixels, relative to the active board. */
    const relative = (r: Rect): Rect => {
      const at = activePlace();
      return { ...r, x: r.x - at.x, y: r.y - at.y };
    };
    /**
     * The sides of the selected board under the pointer (corners take two), with a few pixels of
     * slack: the active board, when it's the only one selected.
     */
    const boardSidesAt = (l: { x: number; y: number }): BoardSides | null => {
      const { selectedBoards, doc } = editor.getState();
      if (selectedBoards.length !== 1 || selectedBoards[0] !== doc.id || doc.board?.locked) return null;
      const cam = camera();
      const [x, y] = [l.x * viewport.dpr, l.y * viewport.dpr];
      const [x0, y0] = [cam.originX, cam.originY];
      const [x1, y1] = [x0 + doc.width * cam.scale, y0 + doc.height * cam.scale];
      const t = 5 * viewport.dpr;
      if (x < x0 - t || x > x1 + t || y < y0 - t || y > y1 + t) return null;
      const sides = {
        left: Math.abs(x - x0) <= t,
        right: Math.abs(x - x1) <= t,
        top: Math.abs(y - y0) <= t,
        bottom: Math.abs(y - y1) <= t,
      };
      return sides.left || sides.right || sides.top || sides.bottom ? sides : null;
    };
    /** The board's rectangle once its `sides` are pulled to file point `p` (at least a pixel). */
    const pulled = (from: Rect, sides: BoardSides, p: Point): Rect => {
      let [x0, y0, x1, y1] = [from.x, from.y, from.x + from.w, from.y + from.h];
      if (sides.left) x0 = Math.min(p.x, x1 - 1);
      if (sides.right) x1 = Math.max(p.x + 1, x0 + 1);
      if (sides.top) y0 = Math.min(p.y, y1 - 1);
      if (sides.bottom) y1 = Math.max(p.y + 1, y0 + 1);
      return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    };

    /** The board whose name is under the pointer, the active one included. */
    const boardLabelAt = (l: { x: number; y: number }) => {
      const { boards } = editor.getState();
      const at = activePlace();
      const cam = camera();
      const x = l.x * viewport.dpr;
      const y = l.y * viewport.dpr;
      return (
        boards.find((b) => {
          const r = labelRect(
            ctx,
            b.name,
            {
              ...cam,
              originX: cam.originX + (b.x - at.x) * cam.scale,
              originY: cam.originY + (b.y - at.y) * cam.scale,
            },
            b.width * cam.scale,
            b.locked,
          );
          return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
        }) ?? null
      );
    };

    const onLabel = (l: { x: number; y: number }) => {
      // Free layers have no name shown above them.
      if (!isBoard(editor.getState().doc)) return false;
      const { doc } = editor.getState();
      const cam = camera();
      const r = labelRect(ctx, doc.name, cam, doc.width * cam.scale, !!doc.board?.locked);
      const x = l.x * viewport.dpr;
      const y = l.y * viewport.dpr;
      return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
    };

    const request = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    redrawRef.current = request;
    const pixelsChanged = () => {
      compositeDirty = true;
      request();
    };

    const resize = () => {
      const r = wrap.getBoundingClientRect();
      viewport.setSize(r.width, r.height, r.left, r.top);
      // Resizing clears the canvas, so skip it when nothing changed and redraw right away
      // (not on the next frame): otherwise a blank frame flashes while dragging a panel.
      const w = Math.max(1, Math.round(r.width * viewport.dpr));
      const h = Math.max(1, Math.round(r.height * viewport.dpr));
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      cancelAnimationFrame(frame);
      draw();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    // The side panels float over the workspace: fitting centers the drawing in the space between.
    viewport.covered = () => {
      const r = wrap.getBoundingClientRect();
      const edge = (selector: string, side: 'left' | 'right') => {
        const panel = document.querySelector(selector);
        if (!panel || getComputedStyle(panel).position === 'fixed') return 0;
        const p = panel.getBoundingClientRect();
        if (!p.width) return 0;
        return side === 'left' ? Math.max(0, p.right - r.left) : Math.max(0, r.right - p.left);
      };
      return { left: edge('.panel-left', 'left'), right: edge('.panel-right', 'right') };
    };

    const onTheme = () => {
      theme = readTheme();
      compositeDirty = true;
      request();
    };
    const media = matchMedia('(prefers-color-scheme: dark)');
    media.addEventListener('change', onTheme);

    const onMotion = (e: MediaQueryListEvent) => {
      reduceMotion = e.matches;
      request();
    };
    motionMedia.addEventListener('change', onMotion);

    const mo = new MutationObserver(onTheme);
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'class', 'style'],
    });

    // The render gap spreads pixels on the canvas, as in the exported file.
    const syncGap = () => {
      const { doc } = editor.getState();
      const { gap, pixelSize } = doc.render;
      viewport.setGapRatio(gap > 0 ? gap / pixelSize : 0, doc.width, doc.height);
    };

    const unsubs = [
      editor.onPixels(pixelsChanged),
      viewport.subscribe(request),
      uiStore.subscribe(request),
      playbackStore.subscribe(request),
      editor.subscribe(() => {
        viewport.showDocument(editor.getState().doc);
        syncGap();
        // A new selection, a layer picked: drawn again over the same pixels.
        request();
      }),
    ];
    viewport.showDocument(editor.getState().doc);
    syncGap();

    const local = (e: { clientX: number; clientY: number }) => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };

    const updateHover = (p: { x: number; y: number } | null) => {
      hover = p;
      const doc = editor.getLive().doc;
      if (!p || p.x < 0 || p.y < 0 || p.x >= doc.width || p.y >= doc.height) {
        hoverStore.set({ x: null, y: null, color: null });
        return;
      }
      if (compositeDirty) updateComposite();
      const d = cctx.getImageData(p.x, p.y, 1, 1).data;
      // Nothing drawn there: the reference image's color, if it shows, as the eyedropper picks it.
      const still = underPixels?.[p.y * doc.width + p.x] ?? 0;
      const under = still
        ? still
        : !d[3] && doc.reference?.visible
          ? referenceColorAt(doc, p.x, p.y)
          : !d[3] && backgroundApart && hasBackground(doc)
            ? doc.background
            : 0;
      hoverStore.set({ x: p.x, y: p.y, color: d[3] ? pack(d[0], d[1], d[2], d[3]) : under || null });
    };

    const touchPoint = (e: { pointerId: number; clientX: number; clientY: number }): TouchPoint => ({
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
    });

    const touchPixel = (point: TouchPoint) => {
      const l = local({ clientX: point.x, clientY: point.y });
      return viewport.toPixel(l.x, l.y);
    };

    let touchGestureActive = false;

    const startTouchStroke = (from: TouchPoint, to: TouchPoint) => {
      const start = touchPixel(from);
      const current = touchPixel(to);
      const started = editor.beginStroke(start, false, { shift: false });

      if (!started) return;
      updateHover(start);

      if (current.x !== start.x || current.y !== start.y) editor.moveStroke(current, { shift: false });
    };

    const longPress = (point: TouchPoint) => {
      if (!touchGestureActive) return;

      const started = editor.beginStroke(touchPixel(point), false, { shift: false }, 'picker');
      if (started) editor.endStroke();

      updateHover(touchPixel(point));
      request();
    };

    const touchGestures = createTouchGestures({ onLongPress: longPress });

    const cancelPendingTouchGesture = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;

      touchGestures.cancel(e.pointerId);
      touchGestureActive = false;
    };

    // Bounds of the layer the Move tool would take, cached until the drawing changes.
    let boundsCache: { key: string; rect: Rect | null } | null = null;
    const moveTargetAt = (p: Point | null, mods: { metaKey: boolean; ctrlKey: boolean }): Rect | null => {
      const state = editor.getState();
      // With a selection, or Cmd/Ctrl held, nothing is picked: no outline.
      if (!p || state.tool !== 'move' || state.selection || panStart || pinch) return null;
      if (mods.metaKey || mods.ctrlKey) return null;
      const k = editor.layerAt(p);
      if (k < 0) {
        const r = movableReference();
        return r && insideReference(r, artPoint(lastLocal)) ? r : null;
      }
      const { doc } = state;
      // A layer in a group outlines the whole group: that's what a drag would move.
      const layers = editor.moveTargetLayers(p);
      const key = `${layers.map((l) => l.id).join()}:${state.revision}`;
      if (boundsCache?.key !== key) boundsCache = { key, rect: unionBounds(layers, doc.width, doc.height) };
      return boundsCache.rect;
    };
    let lastMods = { metaKey: false, ctrlKey: false };
    /**
     * With the Move tool, the active layer is framed like a selected object: the bounds of its
     * pixels, live while it's being moved, cached otherwise.
     */
    // Resizing by a corner handle (Move tool): the rectangle it started from and the corner held.
    let scaleDrag: { from: Rect; corner: number } | null = null;
    // Rotating by dragging outside a corner: the center it turns around and the pointer's start angle.
    let rotateDrag: { center: Point; start: number } | null = null;
    // Skewing by a side handle (Move tool, with Cmd/Ctrl or Skew on): the frame, the side held, and
    // where the pointer started, in art pixels.
    let skewDrag: { from: Rect; side: number; start: Point } | null = null;
    /** A side handle slants instead of resizing: Cmd/Ctrl held, or Skew on in the Move tool's options. */
    const skews = (mods: { metaKey: boolean; ctrlKey: boolean }) =>
      mods.metaKey || mods.ctrlKey || editor.getState().options.skewSides;
    /**
     * The slant while dragging a side: its axis, how many pixels each column (or row) slides, and
     * which edge stays (the one across from the side held). Shift snaps to 2:1, 1:1 or 1:2.
     */
    const skewOf = (
      drag: { from: Rect; side: number; start: Point },
      l: { x: number; y: number },
      shift: boolean,
    ): { axis: SkewAxis; slope: number; fromEnd: boolean } => {
      const p = artPoint(l);
      // The right or left side slides the columns up or down; the top or bottom one the rows.
      const axis: SkewAxis = drag.side === 5 || drag.side === 7 ? 'y' : 'x';
      const d = axis === 'y' ? p.y - drag.start.y : p.x - drag.start.x;
      const span = Math.max(1, (axis === 'y' ? drag.from.w : drag.from.h) - 1);
      let slope = Math.round(d) / span;
      if (shift) {
        const k = [0, ...SKEW_SLOPES].reduce((a, c) =>
          Math.abs(c - Math.abs(slope)) < Math.abs(a - Math.abs(slope)) ? c : a,
        );
        slope = Math.sign(slope) * k;
      }
      return { axis, slope, fromEnd: drag.side === 7 || drag.side === 4 };
    };
    let scaleNote: string | null = null;
    /** Corners of a rectangle, in the order top-left, top-right, bottom-left, bottom-right. */
    const cornersOf = (r: Rect): Point[] => [
      { x: r.x, y: r.y },
      { x: r.x + r.w, y: r.y },
      { x: r.x, y: r.y + r.h },
      { x: r.x + r.w, y: r.y + r.h },
    ];
    /**
     * The handle under the pointer: a corner of the selection, or of the framed active layer (0 to
     * 3: top left, top right, bottom left, bottom right), or one of its sides, anywhere along it
     * (4 to 7: top, right, bottom, left).
     */
    const handleAt = (l: { x: number; y: number }): { rect: Rect; corner: number } | null => {
      const state = editor.getState();
      if (state.tool !== 'move' || editor.isStroking) return null;
      // The selected reference has the same handles as a layer.
      const ref = state.referenceSelected ? movableReference() : null;
      if (state.referenceSelected && !ref) return null;
      const rect = ref ? { x: ref.x, y: ref.y, w: ref.w, h: ref.h } : (state.selection ?? activeLayerBox());
      if (!rect) return null;
      let p = artPoint(l);
      if (ref?.rotation) p = rotateAround(p, rectCenter(rect), (-ref.rotation * Math.PI) / 180);
      const reach = (7 * viewport.dpr) / viewport.scale;
      const corner = cornersOf(rect).findIndex(
        (c) => Math.abs(c.x - p.x) <= reach && Math.abs(c.y - p.y) <= reach,
      );
      if (corner >= 0) return { rect, corner };
      const along = (v: number, from: number, size: number) => v > from + reach && v < from + size - reach;
      const near = (v: number, at: number) => Math.abs(v - at) <= reach / 2;
      const inX = along(p.x, rect.x, rect.w);
      const inY = along(p.y, rect.y, rect.h);
      if (inX && near(p.y, rect.y)) return { rect, corner: 4 };
      if (inY && near(p.x, rect.x + rect.w)) return { rect, corner: 5 };
      if (inX && near(p.y, rect.y + rect.h)) return { rect, corner: 6 };
      if (inY && near(p.x, rect.x)) return { rect, corner: 7 };
      return null;
    };
    /** Just outside a corner of the frame (beyond its handle): where dragging rotates. */
    const rotateZoneAt = (l: { x: number; y: number }): Rect | null => {
      const state = editor.getState();
      if (state.tool !== 'move' || editor.isStroking) return null;
      const ref = state.referenceSelected ? movableReference() : null;
      if (state.referenceSelected && !ref) return null;
      const rect = ref ? { x: ref.x, y: ref.y, w: ref.w, h: ref.h } : (state.selection ?? activeLayerBox());
      if (!rect || handleAt(l)) return null;
      let p = artPoint(l);
      if (ref?.rotation) p = rotateAround(p, rectCenter(rect), (-ref.rotation * Math.PI) / 180);
      const inside = p.x >= rect.x && p.y >= rect.y && p.x <= rect.x + rect.w && p.y <= rect.y + rect.h;
      const reach = (22 * viewport.dpr) / viewport.scale;
      const near = cornersOf(rect).some((c) => Math.hypot(c.x - p.x, c.y - p.y) <= reach);
      return near && !inside ? rect : null;
    };
    const pointerAngle = (center: Point, l: { x: number; y: number }) => {
      const p = artPoint(l);
      return Math.atan2(p.y - center.y, p.x - center.x);
    };

    /**
     * The rectangle while dragging a corner: the opposite corner stays (the center with Alt), Shift
     * keeps the proportions, and sizes snap to whole multiples (×2, ×3, ×½…) unless Cmd/Ctrl is held.
     */
    const scaleRect = (
      from: Rect,
      corner: number,
      l: { x: number; y: number },
      mods: { shiftKey: boolean; altKey: boolean; metaKey: boolean; ctrlKey: boolean },
    ): Rect => {
      const p = artPoint(l);
      const center = { x: from.x + from.w / 2, y: from.y + from.h / 2 };
      // A side resizes one way: its opposite side stays, the other direction keeps its size.
      const side = corner >= 4 ? corner - 4 : -1;
      const horizontal = side === 1 || side === 3;
      const sideAnchor = [
        { x: center.x, y: from.y + from.h },
        { x: from.x, y: center.y },
        { x: center.x, y: from.y },
        { x: from.x + from.w, y: center.y },
      ][side];
      const anchor = mods.altKey ? center : side >= 0 ? sideAnchor : cornersOf(from)[3 - corner];
      const span = mods.altKey ? 2 : 1;
      let fx = side >= 0 && !horizontal ? 1 : (Math.abs(p.x - anchor.x) * span) / from.w;
      let fy = side >= 0 && horizontal ? 1 : (Math.abs(p.y - anchor.y) * span) / from.h;
      if (mods.shiftKey) fx = fy = side >= 0 ? (horizontal ? fx : fy) : Math.max(fx, fy);
      const reach = (6 * viewport.dpr) / viewport.scale;
      const snap = (f: number, size: number) => {
        if (mods.metaKey || mods.ctrlKey) return f;
        const candidates = [1, 2, 3, 4, 5, 6, 8, 1 / 2, 1 / 3, 1 / 4];
        const best = candidates.reduce((a, c) => (Math.abs(c - f) < Math.abs(a - f) ? c : a));
        return Math.abs(best - f) * size <= reach ? best : f;
      };
      fx = snap(fx, from.w);
      fy = mods.shiftKey ? fx : snap(fy, from.h);
      const w = Math.max(1, Math.round(from.w * fx));
      const h = Math.max(1, Math.round(from.h * fy));
      const fmt = (f: number) => (f >= 1 ? `×${+f.toFixed(2)}` : `×1/${Math.round(1 / f)}`);
      const exact = (f: number) => [1, 2, 3, 4, 5, 6, 8, 1 / 2, 1 / 3, 1 / 4].includes(f);
      scaleNote = exact(fx) && exact(fy) ? (fx === fy ? fmt(fx) : `${fmt(fx)} · ${fmt(fy)}`) : null;
      // The direction a side doesn't resize stays centered (it only changes with Shift).
      const keepX = side >= 0 && !horizontal;
      const keepY = side >= 0 && horizontal;
      const x = mods.altKey || keepX ? center.x - w / 2 : p.x < anchor.x ? anchor.x - w : anchor.x;
      const y = mods.altKey || keepY ? center.y - h / 2 : p.y < anchor.y ? anchor.y - h : anchor.y;
      return { x: Math.round(x), y: Math.round(y), w, h };
    };
    let activeBoxCache: { key: string; rect: Rect | null } | null = null;
    /** The pixel selection's box on the board, if there's one. */
    const selectionBox = (live: { selection: Selection | null; doc: PixelDoc }): Rect | null =>
      live.selection ? clipSelection(live.selection, live.doc.width, live.doc.height) : null;
    const activeLayerBox = (): Rect | null => {
      const state = editor.getState();
      if (state.tool !== 'move' || state.selection || state.referenceSelected || !state.layerFramed)
        return null;
      const { doc } = editor.getLive();
      // Several layers selected (a group): framed together.
      const layers = doc.layers.filter((l) => state.selectedLayers.includes(l.id) && isShown(doc, l));
      if (!layers.length) return null;
      if (editor.isStroking || editor.isScaling) return unionBounds(layers, doc.width, doc.height);
      const key = `${layers.map((l) => l.id).join()}:${state.revision}`;
      if (activeBoxCache?.key !== key)
        activeBoxCache = { key, rect: unionBounds(layers, doc.width, doc.height) };
      return activeBoxCache.rect;
    };
    // Last pointer position over the canvas (CSS px), for the reference hit test.
    let lastLocal = { x: 0, y: 0 };

    const touches = () => [...pointers.values()].filter((p) => p.touch);

    const finishStylusTouch = () => {
      const remainingTouches = touches();

      if (pinch && remainingTouches.length < 2) {
        const { cx, cy } = pinch;
        pinch = null;
        viewport.settle(cx, cy);

        // Rebase the pan origin from the remaining finger after the pinch ends.
        panStart = createStylusPanStart(remainingTouches, viewport);

        return;
      }

      if (!remainingTouches.length) panStart = null;
    };

    const cancelActiveTouchGesture = () => {
      if (!touches().length) return;

      // A hovering pen can be detected while a palm is already touching the canvas.
      // Cancel the active touch gesture before it can commit an accidental mark.
      touchGestures.reset();
      touchGestureActive = false;

      pointers.forEach((pointer, id) => {
        if (pointer.touch) pointers.delete(id);
      });

      panStart = null;
      pinch = null;

      if (editor.isStroking) editor.cancelStroke();
    };

    const onPenDetected = (): boolean => {
      if (
        uiStore.get().stylusMode !== 'auto' ||
        navigator.maxTouchPoints <= 0 ||
        !stylus.pointerHover('pen')
      ) {
        return false;
      }

      uiStore.set({ stylusMode: 'on' });
      toast(translate('toast.stylusModeEnabled'));

      return true;
    };

    const updateStylusPressure = (e: PointerEvent): boolean => {
      const active = stylus.pointerPressure(e.pointerType, e.pointerId, e.pressure);
      if (active && !uiStore.get().stylusPressureDetected) {
        uiStore.set({ stylusPressureDetected: true });
      }

      if (active && activeStrokePointerId === e.pointerId) {
        editor.setStrokePressure(e.pressure, true);
      }

      return active;
    };

    // Detect a hovering pen before its first contact with the canvas.
    const onPointerOver = (e: PointerEvent) => {
      if (e.pointerType === 'pen' && onPenDetected()) cancelActiveTouchGesture();
    };

    const pinchInfo = () => {
      const [a, b] = touches();
      const r = canvas.getBoundingClientRect();
      return {
        distance: Math.hypot(a.x - b.x, a.y - b.y),
        cx: (a.x + b.x) / 2 - r.left,
        cy: (a.y + b.y) / 2 - r.top,
      };
    };

    const onDown = (e: PointerEvent) => {
      let pressureActive = false;
      canvas.setPointerCapture(e.pointerId);
      // Back on the canvas, Delete clears pixels again rather than removing the layer clicked in the list.
      const focused = document.activeElement;
      if (focused instanceof HTMLElement && focused.closest('.item-list')) focused.blur();

      if (e.pointerType === 'pen') {
        onPenDetected();

        if (isStylusMode()) cancelActiveTouchGesture();

        stylus.pointerDown(e.pointerType, e.pointerId);
        pressureActive = updateStylusPressure(e);
      }

      if (e.pointerType === 'touch' && stylus.shouldIgnoreTouch(e.pointerType)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch' });

      if (e.pointerType === 'touch') touchGestures.down(touchPoint(e));

      if (e.pointerType === 'touch' && isStylusMode()) {
        const activeTouches = touches();

        if (activeTouches.length === 1) {
          const touch = activeTouches[0];
          panStart = {
            x: touch.x,
            y: touch.y,
            panX: viewport.panX,
            panY: viewport.panY,
          };
        } else if (activeTouches.length === 2) {
          panStart = null;
          pinch = {
            ...pinchInfo(),
            zoom: viewport.zoom,
            panX: viewport.panX,
            panY: viewport.panY,
          };
          updateHover(null);
        }

        return;
      }

      if (e.pointerType === 'touch' && !isStylusMode()) {
        if (touches().length === 1)
          touchGestureActive = !['move', 'hand', 'board', 'spray', 'jumble', 'liquify'].includes(
            editor.getState().tool,
          );
      }

      if (e.pointerType === 'touch' && touches().length >= 2 && (!touchGestureActive || editor.isStroking)) {
        editor.cancelStroke();
        pinch = { ...pinchInfo(), zoom: viewport.zoom, panX: viewport.panX, panY: viewport.panY };
        updateHover(null);
        return;
      }
      if (e.pointerType === 'touch' && touches().length >= 2) return;
      if (pinch) return;
      // Pan: the middle button, Space held, or the hand tool.
      if (e.button === 1 || keyState.space || (e.button === 0 && editor.getState().tool === 'hand')) {
        panStart = { x: e.clientX, y: e.clientY, panX: viewport.panX, panY: viewport.panY };
        canvas.style.cursor = 'grabbing';
        e.preventDefault();
        cancelPendingTouchGesture(e);
        return;
      }
      if (e.button !== 0 && e.button !== 2) return;
      const l = local(e);
      const ruler = e.button === 0 ? rulerAt(l) : null;
      const guide = e.button === 0 && !ruler ? guideAt(l) : null;
      if (ruler || guide) {
        const axis = ruler ?? guide!.axis;
        guideDrag = { axis, index: guide ? guide.index : null, at: edgeAt(axis, l) };
        request();
        cancelPendingTouchGesture(e);
        return;
      }
      const axis = e.button === 0 ? axisAt(l) : null;
      if (axis) {
        axisDrag = axis;
        cancelPendingTouchGesture(e);
        return;
      }
      if (e.button === 0 && !editor.getState().doc.board?.locked && onSun(l)) {
        sunDrag = true;
        cancelPendingTouchGesture(e);
        return;
      }
      // The selected board's sides resize it.
      const st = editor.getState();
      const sides = e.button === 0 ? boardSidesAt(l) : null;
      if (sides) {
        const at = activePlace();
        const from = { x: at.x, y: at.y, w: st.doc.width, h: st.doc.height };
        boardResize = { from, sides, rect: from };
        cancelPendingTouchGesture(e);
        return;
      }
      // A board's name moves it, and a click selects it, to resize it by its sides: even when it's
      // the file's only board.
      if (e.button === 0) {
        const named = boardLabelAt(l);
        if (named && !named.locked) {
          startBoardDrag(named, filePoint(l), e.altKey);
          cancelPendingTouchGesture(e);
          return;
        }
      }
      // The frame name is renamed by double-click, so clicking it never draws.
      if (onLabel(l) && !editor.getState().doc.board?.locked) {
        cancelPendingTouchGesture(e);
        return;
      }
      let p = viewport.toPixel(l.x, l.y);
      // Another board of the file: a click makes it the active one, and draws nothing.
      const { doc } = editor.getState();
      const outside = p.x < 0 || p.y < 0 || p.x >= doc.width || p.y >= doc.height;
      const board = (outside || doc.board?.locked) && e.button === 0 ? boardAt(p) : null;
      if (
        !board &&
        (outside || !!doc.board?.locked) &&
        st.boards.some(
          (b) =>
            b.locked &&
            p.x + (doc.board?.x ?? 0) >= b.x &&
            p.x + (doc.board?.x ?? 0) < b.x + b.width &&
            p.y + (doc.board?.y ?? 0) >=
              b.y - Math.ceil(((LABEL.size + LABEL.gap + 4) * viewport.dpr) / viewport.scale) &&
            p.y + (doc.board?.y ?? 0) < b.y + b.height,
        )
      ) {
        if (TOOLS[st.tool].editsPixels) toast(translate('toast.boardLocked'));
        cancelPendingTouchGesture(e);
        return;
      }
      // The board tool: a board, the active one or another, is dragged by its body too (a click
      // selects it, Alt-drag copies it); beside every board, a drag draws a new one, corner to corner.
      if (st.tool === 'board' && e.button === 0) {
        const at = activePlace();
        const target = board ?? (!outside ? st.boards.find((b) => b.id === st.doc.id) : null);
        if (target?.locked) return;
        if (target) startBoardDrag(target, filePoint(l), e.altKey);
        else boardDraft = { a: { x: p.x + at.x, y: p.y + at.y }, b: { x: p.x + at.x, y: p.y + at.y } };
        cancelPendingTouchGesture(e);
        return;
      }
      // Free layers under the pointer, beside the boards: they become the active ones.
      const free = !board && outside && e.button === 0 && onFreeLayer(p) ? editor.freeZone() : null;
      if (board || free) {
        const before = activePlace();
        editor.switchBoard(board ? board.id : free!.id);
        // The Move tool takes what's under the pointer at once, to drag it in the same gesture.
        if (editor.getState().tool !== 'move') {
          cancelPendingTouchGesture(e);
          return;
        }
        const after = activePlace();
        p = { x: p.x + before.x - after.x, y: p.y + before.y - after.y };
      }
      updateHover(p);
      // Right-click with the Move tool, as in Figma: what's under the pointer gets picked, and its menu opens.
      if (e.button === 2 && editor.getState().tool === 'move' && openLayerMenuAt(p, e)) return;
      if (e.button === 0 && beginRefDrag(l, e.metaKey || e.ctrlKey)) {
        cancelPendingTouchGesture(e);
        return;
      }
      if (e.button === 0) {
        const handle = handleAt(l);
        const side = handle && handle.corner >= 4 && skews(e) && !editor.getState().referenceSelected;
        const slanted = side && editor.beginSkew();
        if (handle && slanted) {
          skewDrag = { from: slanted, side: handle.corner, start: artPoint(l) };
          scaleNote = '0';
          request();
          cancelPendingTouchGesture(e);
          return;
        }
        const from = handle && editor.beginScale();
        if (handle && from) {
          scaleDrag = { from, corner: handle.corner };
          cancelPendingTouchGesture(e);
          return;
        }
        const zone = rotateZoneAt(l);
        const rotating = zone && editor.beginRotate();
        if (rotating) {
          const center = { x: rotating.x + rotating.w / 2, y: rotating.y + rotating.h / 2 };
          rotateDrag = { center, start: pointerAngle(center, l) };
          scaleNote = '0°';
          request();
          cancelPendingTouchGesture(e);
          return;
        }
      }
      const tool = editor.getState().tool;
      const override = e.altKey && DRAWING_TOOLS.includes(tool) ? 'picker' : undefined;
      if (e.pointerType === 'touch' && touchGestureActive) return;
      const started = editor.beginStroke(
        p,
        e.button === 2,
        {
          shift: e.shiftKey,
          keepLayer: e.metaKey || e.ctrlKey,
          duplicate: e.altKey,
          add: e.shiftKey,
          snap: e.shiftKey && (e.metaKey || e.ctrlKey),
        },
        override,
        e.pointerType === 'pen' ? { value: e.pressure, active: pressureActive } : undefined,
      );

      if (started && !override && e.pointerType === 'pen') {
        activeStrokePointerId = e.pointerId;
      }

      // The spray and the jumble keep going while the pointer holds still, like a real can.
      if (started && !override && (tool === 'spray' || tool === 'jumble' || tool === 'liquify')) {
        clearInterval(sprayTimer);
        sprayTimer = window.setInterval(() => {
          if (editor.isStroking && hover) editor.moveStroke(hover, { shift: false });
          else clearInterval(sprayTimer);
        }, 50);
      }
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'pen') onPenDetected();

      if (pointers.has(e.pointerId))
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch' });

      const touchMove =
        e.pointerType === 'touch' ? touchGestures.move(touchPoint(e)) : { type: 'none' as const };

      if (e.pointerType === 'touch' && isStylusMode()) {
        if (stylus.hasActivePointer()) return;

        if (pinch) {
          const info = pinchInfo();
          viewport.pinch(pinch, (pinch.zoom * info.distance) / Math.max(1, pinch.distance), info.cx, info.cy);
        } else if (panStart) {
          viewport.set({
            zoom: viewport.zoom,
            panX: panStart.panX + e.clientX - panStart.x,
            panY: panStart.panY + e.clientY - panStart.y,
          });
        }

        return;
      }

      if (e.pointerType === 'touch' && touchMove.type === 'pinch-start' && !pinch) {
        editor.cancelStroke();
        pinch = {
          ...pinchInfo(),
          zoom: viewport.zoom,
          panX: viewport.panX,
          panY: viewport.panY,
        };
        updateHover(null);
      }

      if (e.pointerType === 'touch' && touchGestureActive && touchMove.type === 'draw-start') {
        startTouchStroke(touchMove.from, touchMove.to);
      }

      if (pinch) {
        const info = pinchInfo();
        viewport.pinch(pinch, (pinch.zoom * info.distance) / Math.max(1, pinch.distance), info.cx, info.cy);
        return;
      }
      if (e.pointerType === 'touch' && touchGestureActive && touchMove.type === 'none' && !editor.isStroking)
        return;
      if (panStart) {
        viewport.set({
          zoom: viewport.zoom,
          panX: panStart.panX + e.clientX - panStart.x,
          panY: panStart.panY + e.clientY - panStart.y,
        });
        return;
      }
      if (guideDrag) {
        guideDrag.at = edgeAt(guideDrag.axis, local(e));
        request();
        return;
      }
      if (boardDrag) {
        const p = filePoint(local(e));
        const [dx, dy] = [p.x - boardDrag.start.x, p.y - boardDrag.start.y];
        if ((dx || dy) && !boardDrag.moved) {
          boardDrag.moved = true;
          editor.beginBoardMove();
          // Alt-drag: a copy is made where the board is, and it's the copy that moves.
          if (boardDrag.copy) {
            const origin = boardDrag.items[0].from;
            editor.duplicateBoard(boardDrag.id, origin);
            const copyId = editor.getState().doc.id;
            boardDrag.id = copyId;
            boardDrag.items = [{ id: copyId, from: origin }];
          }
        }
        if (boardDrag.moved) {
          for (const item of boardDrag.items) {
            editor.moveBoard(item.id, item.from.x + dx, item.from.y + dy);
          }
        }
        return;
      }
      if (boardDraft) {
        boardDraft.b = filePoint(local(e));
        request();
        return;
      }
      if (boardResize) {
        boardResize.rect = pulled(boardResize.from, boardResize.sides, filePoint(local(e)));
        request();
        return;
      }
      if (axisDrag) {
        dragAxis(local(e));
        return;
      }
      if (sunDrag) {
        dragSun(local(e), false);
        return;
      }
      if (refDrag) {
        dragRef(local(e), false, e.shiftKey);
        return;
      }
      if (rotateDrag) {
        // Degrees, clockwise on screen, in -180..180; Shift snaps to 15°.
        let deg = ((pointerAngle(rotateDrag.center, local(e)) - rotateDrag.start) * 180) / Math.PI;
        deg = ((((deg + 180) % 360) + 360) % 360) - 180;
        deg = e.shiftKey ? Math.round(deg / 15) * 15 : Math.round(deg);
        if (deg === -180) deg = 180;
        scaleNote = `${deg}°`;
        editor.previewRotate(deg);
        request();
        return;
      }
      if (skewDrag) {
        const { axis, slope, fromEnd } = skewOf(skewDrag, local(e), e.shiftKey);
        const clean = [0, ...SKEW_SLOPES].includes(Math.abs(slope));
        const span = (axis === 'y' ? skewDrag.from.w : skewDrag.from.h) - 1;
        scaleNote = clean ? slopeName(axis, slope) : `${Math.round(slope * span)} px`;
        editor.previewSkew(axis, slope, fromEnd);
        request();
        return;
      }
      if (scaleDrag) {
        editor.previewScale(scaleRect(scaleDrag.from, scaleDrag.corner, local(e), e));
        request();
        return;
      }
      const here = local(e);
      const onAxis = editor.isStroking ? null : (axisAt(here) ?? guideAt(here)?.axis ?? null);
      canvas.classList.toggle('on-axis-x', onAxis === 'x');
      canvas.classList.toggle('on-axis-y', onAxis === 'y');
      canvas.classList.toggle('on-ruler', !editor.isStroking && rulerAt(here) !== null);
      canvas.classList.toggle('on-sun', !editor.isStroking && onSun(here));
      const events = editor.isStroking && e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      for (const ev of events.length ? events : [e]) {
        if (ev.pointerType === 'pen') updateStylusPressure(ev);
        const l = local(ev);
        const p = viewport.toPixel(l.x, l.y);
        if (editor.isStroking) editor.moveStroke(p, { shift: ev.shiftKey });
        hover = p;
      }
      updateHover(hover);
      if (!editor.isStroking) canvas.classList.toggle('on-label', onLabel(local(e)));
      lastMods = { metaKey: e.metaKey, ctrlKey: e.ctrlKey };
      lastLocal = local(e);
      // Over a corner handle, or a side of the selected board, the cursor says it resizes.
      const handle = editor.isStroking ? null : handleAt(lastLocal);
      const side = editor.isStroking ? null : boardSidesAt(lastLocal);
      const corner = (a: boolean, b: boolean) => (side ? a : false) || (!side && b);
      canvas.classList.toggle(
        'on-handle-nwse',
        corner(
          !!side && ((side.left && side.top) || (side.right && side.bottom)),
          !!handle && (handle.corner === 0 || handle.corner === 3),
        ),
      );
      canvas.classList.toggle(
        'on-handle-nesw',
        corner(
          !!side && ((side.right && side.top) || (side.left && side.bottom)),
          !!handle && (handle.corner === 1 || handle.corner === 2),
        ),
      );
      // A side that slants slides the other way: the cursor says which.
      const slants = !!handle && handle.corner >= 4 && skews(e);
      const across = (a: number, b: number) => !!handle && (handle.corner === a || handle.corner === b);
      canvas.classList.toggle(
        'on-handle-ns',
        corner(
          !!side && (side.top || side.bottom) && !side.left && !side.right,
          slants ? across(5, 7) : across(4, 6),
        ),
      );
      canvas.classList.toggle(
        'on-handle-ew',
        corner(
          !!side && (side.left || side.right) && !side.top && !side.bottom,
          slants ? across(4, 6) : across(5, 7),
        ),
      );
      canvas.classList.toggle('on-rotate', !editor.isStroking && !handle && rotateZoneAt(lastLocal) !== null);
      // Alt picks a color with drawing tools: show the eyedropper while it is held.
      canvas.classList.toggle('alt-pick', e.altKey && DRAWING_TOOLS.includes(editor.getState().tool));
      request();
    };

    const onUp = (e: PointerEvent) => {
      clearInterval(sprayTimer);
      // Unlike a mouse or a hovering pen, a lifted finger isn't anywhere: no brush left where it was.
      if (e.pointerType === 'touch')
        queueMicrotask(() => {
          if (!touches().length && !editor.isStroking) {
            updateHover(null);
            request();
          }
        });
      if (e.pointerType === 'pen') stylus.pointerEnd(e.pointerType, e.pointerId);

      if (activeStrokePointerId === e.pointerId) {
        activeStrokePointerId = null;
      }

      const touchEnd = e.pointerType === 'touch' ? touchGestures.up(e.pointerId) : { type: 'none' as const };

      if (e.pointerType === 'touch' && isStylusMode()) {
        pointers.delete(e.pointerId);

        if (touchEnd.type === 'tap') {
          if (touchEnd.fingers === 2) editor.undo();
          if (touchEnd.fingers === 3) editor.redo();
        }

        finishStylusTouch();
        return;
      }

      pointers.delete(e.pointerId);
      const gestureActive = touchGestureActive;
      if (e.pointerType === 'touch' && !touches().length) touchGestureActive = false;

      if (e.pointerType === 'touch' && touchEnd.type === 'tap' && (touchEnd.fingers !== 1 || gestureActive)) {
        if (touchEnd.fingers === 1) {
          const point = touchPoint(e);
          startTouchStroke(point, point);
          editor.endStroke();
        }

        if (touchEnd.fingers === 2) editor.undo();
        if (touchEnd.fingers === 3) editor.redo();

        return;
      }

      if (pinch) {
        if (touches().length < 2) {
          const info = { cx: pinch.cx, cy: pinch.cy };
          pinch = null;
          viewport.settle(info.cx, info.cy);
        }
        return;
      }
      if (e.pointerType === 'touch' && gestureActive && touchEnd.type === 'none') return;
      if (panStart) {
        panStart = null;
        canvas.style.cursor = '';
        return;
      }
      if (boardDrag) {
        const { id, items, moved } = boardDrag;
        boardDrag = null;
        if (moved) {
          editor.endBoardMove();
          // Keep the multi-selection when dragging several selected boards together.
          if (items.length === 1) editor.selectBoards([id]);
        } else {
          editor.selectBoards([id], e.shiftKey);
        }
        return;
      }
      if (boardResize) {
        const { rect } = boardResize;
        boardResize = null;
        editor.resizeBoardTo(rect);
        request();
        return;
      }
      if (boardDraft) {
        const r = draftRect(boardDraft);
        boardDraft = null;
        if (r.w > 1 && r.h > 1) editor.addBoard(r.x, r.y, r.w, r.h);
        else editor.selectBoards([]);
        request();
        return;
      }
      if (guideDrag) {
        // Dropped back on its ruler: no guide (a new one is dropped, an existing one removed).
        const { axis, index, at } = guideDrag;
        guideDrag = null;
        if (rulerAt(local(e)) === axis) {
          if (index !== null) editor.setGuide(axis, index, null);
        } else editor.setGuide(axis, index, at);
        request();
        return;
      }
      if (axisDrag) {
        axisDrag = null;
        return;
      }
      if (sunDrag) {
        dragSun(local(e), true);
        sunDrag = false;
        return;
      }
      if (refDrag) {
        dragRef(local(e), true, e.shiftKey);
        refDrag = null;
        scaleNote = null;
        request();
        return;
      }
      if (scaleDrag || rotateDrag || skewDrag) {
        editor.endScale();
        scaleDrag = null;
        rotateDrag = null;
        skewDrag = null;
        scaleNote = null;
        request();
        return;
      }
      // A layer dragged with the Move tool and let go over another board goes onto that board;
      // let go beside every board, it stays there, outside them, like in Figma.
      const st = editor.getState();
      const moving =
        st.tool === 'move' &&
        editor.isStroking &&
        !editor.marqueeRect() &&
        !st.selection &&
        st.selectedLayers.length === 1 &&
        !st.selectedGroup;
      const p = viewport.toPixel(local(e).x, local(e).y);
      const outside = p.x < 0 || p.y < 0 || p.x >= st.doc.width || p.y >= st.doc.height;
      const target = moving && outside ? boardAt(p) : null;
      editor.endStroke();
      const { doc } = editor.getState();
      const id = doc.layers[doc.activeLayer].id;
      if (target) editor.moveLayerToBoard(id, target.id);
      else if (moving && outside && isBoard(doc)) editor.moveLayerOut(id);
    };

    const onCancel = (e: PointerEvent) => {
      clearInterval(sprayTimer);
      if (e.pointerType === 'pen') stylus.pointerEnd(e.pointerType, e.pointerId);

      if (activeStrokePointerId === e.pointerId) {
        activeStrokePointerId = null;
      }

      if (e.pointerType === 'touch') touchGestures.cancel(e.pointerId);

      if (e.pointerType === 'touch' && isStylusMode()) {
        pointers.delete(e.pointerId);
        finishStylusTouch();

        return;
      }

      pointers.delete(e.pointerId);
      if (!touches().length) touchGestureActive = false;
      editor.cancelStroke();
      panStart = null;
      pinch = null;
      axisDrag = null;
      sunDrag = false;
      boardDrag = null;
      boardDraft = null;
      boardResize = null;
      guideDrag = null;
      if (refDrag) editor.updateReference({ ...refDrag.rect, rotation: refDrag.rotation });
      refDrag = null;
      if (scaleDrag || rotateDrag || skewDrag) editor.cancelScale();
      scaleDrag = null;
      rotateDrag = null;
      skewDrag = null;
      scaleNote = null;
    };

    const onLeave = (e: PointerEvent) => {
      if (e.pointerType !== 'touch' && !editor.isStroking) {
        updateHover(null);
        request();
      }
    };

    let wheelAccumulator = 0;
    /** Until when wheel events are taken for a trackpad gesture (see onWheel). */
    let trackpadUntil = 0;
    /** Lands a pinch on a whole zoom once the fingers stop. */
    let settleTimer = 0;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const l = local(e);
      // Like Figma: two fingers on a trackpad pan, in any direction; a pinch (which the browser
      // sends with Ctrl) or Cmd/Ctrl with the wheel zooms; a mouse wheel zooms, Shift with it pans
      // sideways. A trackpad is told apart by its events: pixel deltas, small or sideways ones, in a
      // gesture that's remembered for a moment, so a fast swipe isn't taken for a wheel.
      const zoomKey = e.ctrlKey || e.metaKey;
      const now = performance.now();
      const looksTrackpad =
        e.deltaMode === 0 && (e.deltaX !== 0 || !Number.isInteger(e.deltaY) || Math.abs(e.deltaY) < 40);
      if (looksTrackpad) trackpadUntil = now + 400;
      const trackpad = looksTrackpad || now < trackpadUntil;
      if (!zoomKey && trackpad) {
        trackpadUntil = now + 400;
        return viewport.panBy(-e.deltaX, -e.deltaY);
      }
      if (e.shiftKey && !zoomKey) return viewport.panBy(-(e.deltaY || e.deltaX), 0);
      if (!zoomKey && Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.2) return viewport.panBy(-e.deltaX, 0);
      // A pinch, or Cmd/Ctrl with two fingers: a continuous zoom that follows the fingers, landing
      // on a whole zoom (crisp pixels) once they stop.
      if (zoomKey && trackpad) {
        viewport.zoomBy(Math.exp(-e.deltaY * 0.012), l.x, l.y);
        clearTimeout(settleTimer);
        settleTimer = window.setTimeout(() => viewport.settle(l.x, l.y, true), 140);
        return;
      }
      // A mouse wheel: one zoom level per notch, gliding there.
      wheelAccumulator += e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY;
      const threshold = 50;
      while (Math.abs(wheelAccumulator) >= threshold) {
        viewport.step(wheelAccumulator < 0 ? 1 : -1, l.x, l.y);
        wheelAccumulator -= Math.sign(wheelAccumulator) * threshold;
      }
    };

    // Tapping the canvas closes the mobile sheets instead of drawing.
    const closeSheets = (e: PointerEvent) => {
      if (uiStore.get().sheet) {
        e.stopPropagation();
        uiStore.set({ sheet: null });
      }
    };

    const noMenu = (e: Event) => e.preventDefault();
    /** The menu of the layer or group at `p`, opened at the pointer. False with nothing there. */
    const openLayerMenuAt = (p: Point, e: PointerEvent): boolean => {
      const target = editor.menuTargetAt(p);
      if (!target) return false;
      const group = 'group' in target ? findGroup(editor.getState().doc, target.group) : undefined;
      const items =
        'group' in target
          ? group && groupMenuItems(editor, actions, group)
          : layerMenuItems(editor, actions, target.layer);
      if (!items) return false;
      // The menu opens under an anchor: a point where the pointer is.
      const anchor = document.createElement('div');
      anchor.style.cssText = `position: fixed; left: ${e.clientX}px; top: ${e.clientY}px; width: 1px; height: 1px`;
      document.body.append(anchor);
      openMenu(anchor, items, { onClose: () => anchor.remove() });
      return true;
    };
    // Double-click: on the frame name, rename; on an axis grip, put the axis back in the middle;
    // with the Move tool on a group, go into it (to a subgroup, then a layer).
    const onDoubleClick = (e: MouseEvent) => {
      const l = local(e);
      const axis = axisAt(l);
      if (axis) editor.setMirrorAxis(axis, null);
      else if (onLabel(l) && !editor.getState().doc.board?.locked) setRenaming(true);
      else if (editor.getState().tool === 'move') editor.enterAt(viewport.toPixel(l.x, l.y));
    };
    wrap.addEventListener('pointerdown', closeSheets, true);
    canvas.addEventListener('pointerover', onPointerOver);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onCancel);
    canvas.addEventListener('pointerleave', onLeave);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('contextmenu', noMenu);
    canvas.addEventListener('dblclick', onDoubleClick);
    const onAlt = (e: KeyboardEvent) => {
      if (e.key !== 'Alt' || altHeld === (e.type === 'keydown')) return;
      altHeld = e.type === 'keydown';
      request();
    };
    const onBlur = () => {
      altHeld = false;
      request();
    };
    window.addEventListener('keydown', onAlt);
    window.addEventListener('keyup', onAlt);
    window.addEventListener('blur', onBlur);

    return () => {
      window.removeEventListener('keydown', onAlt);
      window.removeEventListener('keyup', onAlt);
      window.removeEventListener('blur', onBlur);
      cancelAnimationFrame(frame);
      ro.disconnect();
      mo.disconnect();
      media.removeEventListener('change', onTheme);
      motionMedia.removeEventListener('change', onMotion);
      unsubs.forEach((u) => u());
      wrap.removeEventListener('pointerdown', closeSheets, true);
      canvas.removeEventListener('pointerover', onPointerOver);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onCancel);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('wheel', onWheel);
      clearTimeout(settleTimer);
      touchGestures.reset();
      stylus.reset();
      canvas.removeEventListener('contextmenu', noMenu);
      canvas.removeEventListener('dblclick', onDoubleClick);
    };
  }, [editor, actions]);

  return (
    <div
      ref={wrapRef}
      className={`canvas-wrap${dropping ? ' is-dropping' : ''}`}
      data-tool={tool}
      data-drop-label={t('canvas.drop')}
      onDragOver={(e) => {
        e.preventDefault();
        // A component from the Components list isn't a file: no "drop an image" overlay.
        if (e.dataTransfer.types.includes(COMPONENT_MIME)) e.dataTransfer.dropEffect = 'copy';
        else setDropping(true);
      }}
      onDragLeave={() => setDropping(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDropping(false);
        const component = e.dataTransfer.getData(COMPONENT_MIME);
        const canvas = canvasRef.current;
        if (component && canvas) {
          const r = canvas.getBoundingClientRect();
          let p = viewport.toPixel(e.clientX - r.left, e.clientY - r.top);
          // Dropped on another board of the file: the instance goes there, the board becomes the
          // active one. A component can have instances on any board.
          const st = editor.getState();
          const here = st.boards.find((b) => b.id === st.doc.id);
          if (here && (p.x < 0 || p.y < 0 || p.x >= st.doc.width || p.y >= st.doc.height)) {
            const fx = here.x + p.x;
            const fy = here.y + p.y;
            const target = st.boards.find(
              (b) => b.id !== here.id && fx >= b.x && fx < b.x + b.width && fy >= b.y && fy < b.y + b.height,
            );
            if (target) {
              editor.switchBoard(target.id);
              p = { x: fx - target.x, y: fy - target.y };
            }
          }
          editor.addInstanceAt(component, p);
          return;
        }
        const file = e.dataTransfer.files[0];

        if (file) {
          if (/\.(?:ase|aseprite)$/i.test(file.name)) {
            void actions.openAsepriteDocument(file);
          } else if (/\.piskel$/i.test(file.name)) {
            void actions.openPiskelDocument(file);
          } else if (/\.psd$/i.test(file.name)) {
            void actions.openPsdDocument(file);
          } else {
            void actions.importImage(file);
          }
        }
      }}
    >
      <canvas ref={canvasRef} className={grayscale ? 'canvas is-grayscale' : 'canvas'} />
      {/* A file with no board: a word in the middle, and a button to make one. */}
      {noBoard && (
        <div className="no-board">
          <p>{t('board.none')}</p>
          <button type="button" className="btn btn-primary" onClick={() => editor.addBoardBeside()}>
            {t('board.create')}
          </button>
          <p className="muted">{t('board.createHint')}</p>
        </div>
      )}
      {renaming && (
        <input
          className="frame-name-input"
          defaultValue={docName}
          autoFocus
          onFocus={(e) => e.currentTarget.select()}
          style={{
            left: viewport.originX / viewport.dpr,
            top: viewport.originY / viewport.dpr - LABEL.gap,
          }}
          onBlur={(e) => {
            editor.renameBoard(docId, e.currentTarget.value);
            setRenaming(false);
          }}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Enter') e.currentTarget.blur();
            if (e.key === 'Escape') {
              e.currentTarget.value = docName;
              e.currentTarget.blur();
            }
          }}
        />
      )}
    </div>
  );
}
