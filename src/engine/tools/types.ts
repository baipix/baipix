import type { RampDirection } from '../isoRamp';
import type { TileEdges } from '../isoPlane';

/** How an isometric cylinder stands: upright, or lying along the left or the right axis. */
export type CylinderAxis = 'up' | 'left' | 'right';
export const CYLINDER_AXES: CylinderAxis[] = ['up', 'left', 'right'];
import type { FaceColors } from '../isoBox';
import type { Selection } from '../selection';
import type { IsoPlane } from '../isoPlane';
import type { Color } from '../color';
import type { Layer, PixelDoc } from '../document';
import type { Outside } from '../outside';
import type { PixelBlock } from '../region';
import type { DitherPattern } from '../dither';
import type { GradientDither, GradientShape, GradientStop } from '../gradient';
import type { LiquifyMode } from './liquify';
import type { Point } from '../math';
import type { NatureStampId, NatureStampPreset } from '../stampBrushes';
import type { PaletteIndex, ShadeMode } from '../palette';

export type ToolId =
  | 'move'
  | 'select'
  | 'lassoSelect'
  | 'wand'
  | 'hand'
  | 'pencil'
  | 'eraser'
  | 'bucket'
  | 'gradient'
  | 'line'
  | 'rect'
  | 'roundRect'
  | 'ellipse'
  | 'triangle'
  | 'star'
  | 'polygon'
  | 'heart'
  | 'box'
  | 'cylinder'
  | 'pyramid'
  | 'ramp'
  | 'board'
  | 'shade'
  | 'lighten'
  | 'blur'
  | 'spray'
  | 'stamp'
  | 'jumble'
  | 'lassoFill'
  | 'liquify'
  | 'picker';

/** Tools whose brush size or Spray density can be controlled by stylus pressure. */
export const PRESSURE_TOOLS: ReadonlySet<ToolId> = new Set<ToolId>([
  'pencil',
  'eraser',
  'shade',
  'lighten',
  'blur',
  'spray',
]);

export interface ToolOptions {
  size: number;
  /** Whether a pressure-capable stylus varies supported brush tools. */
  pressureEnabled: boolean;
  /** Quadratic pressure response control, from 0 (slower) to 100 (faster); 50 is linear. */
  pressureCurve: number;
  /** Round brush tip instead of a square one (sizes 3 and up). */
  roundTip: boolean;
  /** Semi-transparent colors mix with what's underneath instead of replacing it. */
  blend: boolean;
  /**
   * Pencil: each pass mixes the color into the pixel under it by `mixStrength`, and the result is
   * brought back to the palette, like watercolor that stays in it.
   */
  mix: boolean;
  /** Pencil, Mix: how far a pass goes toward the brush's color, 10 to 90%. */
  mixStrength: number;
  /** Freehand strokes follow the pointer on a string this many pixels long (0: off), to smooth wobbles. */
  stabilizer: number;
  /** Pencil: when the stroke ends, close it and fill the shape it draws (lasso fill). */
  lassoFill: boolean;
  /** Pencil: the stroke is outlined as it goes, 1 pixel around it, in a darker shade of its color. */
  outlinePaint: boolean;
  /** Pencil: id of the custom brush to paint with, or null for the normal tip. */
  customBrush: string | null;
  /** Stamp tool: the stamp it places. */
  natureStamp: NatureStampId;
  /** Stamp tool: density as a percentage of the default spacing (100: normal). */
  natureStampDensity: number;
  /** Stamp tool: remap stamp shades to the current palette. */
  stampPaletteColors: boolean;
  /** Custom brush: paint with its own colors (true) or as a stencil in the current color. */
  brushOwnColors: boolean;
  /** Liquify: push pixels along, or expand or shrink them around the brush's center. */
  liquifyMode: LiquifyMode;
  /** Liquify: diameter of the brush, in pixels. */
  liquifySize: number;
  /** Liquify: how much each dab warps, 1 to 100. */
  liquifyStrength: number;
  pixelPerfect: boolean;
  /** Line: every line snaps to the clean slopes, as with Shift, and Shift draws a free one. */
  perfectAngles: boolean;
  /** Move: dragging a side of the frame slants it, as with Cmd/Ctrl (on a tablet, without the key). */
  skewSides: boolean;
  dither: boolean;
  /** Which dithering pattern `dither` uses. */
  ditherPattern: DitherPattern;
  filled: boolean;
  /** Corner radius of the rounded rectangle, in pixels. */
  radius: number;
  /** Polygon: how many sides, 3 to 12. */
  polygonSides: number;
  /** Polygon: a side on top instead of a corner. */
  polygonFlatTop: boolean;
  contiguous: boolean;
  blurStrength: number;
  blurSnap: boolean;
  /** How lighten and shade pick the next color. */
  shadeMode: ShadeMode;
  /** Steps per stroke in the free mode, 1 to 3. */
  shadeStrength: number;
  /** Free mode: highlights toward yellow, shadows toward blue-violet. */
  shadeHueShift: boolean;
  /** Spray: diameter of the circle, in pixels. */
  spraySize: number;
  /** Spray: how many pixels each dab drops, 1 to 100. */
  sprayDensity: number;
  /** Spray: give each pixel a random opacity. */
  sprayOpacity: boolean;
  /** Jumble: side of the square whose pixels get shuffled. */
  jumbleSize: number;
  /** Jumble: how many swaps per step, 1 to 3. */
  jumbleStrength: number;
  /** Gradient: linear, radial, angular or diamond. */
  gradientShape: GradientShape;
  /** Gradient: how one stop fades into the next. */
  gradientDither: GradientDither;
  /** Gradient: its stops, or null for the primary color to the secondary. */
  gradientStops: GradientStop[] | null;
  /** Gradient: fill the whole layer, not only the area of the same color under the first click. */
  gradientLayer: boolean;
  /** Magic wand: the area of the color clicked (true), or that color everywhere. */
  wandContiguous: boolean;
  /** Isometric box: its width and depth in 2:1 steps (set by the drag), and its height in pixels. */
  boxWidth: number;
  boxDepth: number;
  boxHeight: number;
  /** Rectangle and ellipse, on an isometric grid: flat, on the left or right wall, or on the ground. */
  plane: IsoPlane;
  /** Isometric box: an outline in a darker color around it. */
  boxOutline: boolean;
  /** Isometric box: the top's front edges one step lighter, the classic highlight. */
  boxLight: boolean;
  /** Floor tiles (the rectangle on the ground): the edges that get an outline. */
  tileEdges: TileEdges;
  /** Isometric cylinder: standing up, or lying along the left face's axis or the right one's. */
  cylinderAxis: CylinderAxis;
  /** Isometric ramp: where it rises, and its number of steps (0: a smooth slope). */
  rampDirection: RampDirection;
  rampSteps: number;
  /** Isometric box: a bevel along the top's edges, and one on the front upright corner. */
  boxBevelTop: boolean;
  boxBevelSides: boolean;
  /** Isometric volumes: a line in the outline's color between the faces, not only around them. */
  boxEdges: boolean;
  /** Isometric volumes: the faces' colors picked by hand, or null to shade them from the color. */
  boxFaces: FaceColors | null;
}

export const DEFAULT_TOOL_OPTIONS: ToolOptions = {
  size: 1,
  pressureEnabled: false,
  pressureCurve: 50,
  roundTip: false,
  blend: false,
  mix: false,
  mixStrength: 50,
  stabilizer: 0,
  lassoFill: false,
  outlinePaint: false,
  customBrush: null,
  natureStamp: 'grassTufts',
  natureStampDensity: 100,
  stampPaletteColors: true,
  brushOwnColors: true,
  liquifyMode: 'push',
  liquifySize: 12,
  liquifyStrength: 50,
  pixelPerfect: true,
  perfectAngles: false,
  skewSides: false,
  dither: false,
  ditherPattern: 'checker',
  filled: false,
  radius: 2,
  polygonSides: 6,
  polygonFlatTop: false,
  contiguous: true,
  blurStrength: 1,
  blurSnap: true,
  shadeMode: 'ramp',
  shadeStrength: 1,
  shadeHueShift: true,
  spraySize: 8,
  sprayDensity: 30,
  sprayOpacity: false,
  jumbleSize: 6,
  jumbleStrength: 1,
  gradientShape: 'linear',
  gradientDither: 'bayer',
  gradientStops: null,
  gradientLayer: false,
  wandContiguous: true,
  boxWidth: 4,
  boxDepth: 4,
  boxHeight: 8,
  boxOutline: false,
  plane: 'flat',
  boxLight: false,
  tileEdges: { nw: true, ne: true, sw: true, se: true },
  cylinderAxis: 'up',
  rampDirection: 'se',
  rampSteps: 0,
  boxBevelTop: false,
  boxBevelSides: false,
  boxEdges: false,
  boxFaces: null,
};

export interface Modifiers {
  shift: boolean;
  /** Move tool: Cmd/Ctrl held, move the active layer instead of the one under the pointer. */
  keepLayer?: boolean;
  /** Move tool: Alt held, the layers taken are copied and the copies move. */
  duplicate?: boolean;
  /** Move tool: Shift held, what's clicked joins the selected layers, or leaves them. */
  add?: boolean;
  /** Pencil and eraser: Cmd/Ctrl held with Shift, the straight line snaps to the line tool's angles. */
  snap?: boolean;
}

/** Everything a tool needs during one pointer gesture. Created by the editor on pointer down. */
export interface Stroke {
  doc: PixelDoc;
  layer: Layer;
  /** Layer pixels as they were when the stroke started. */
  base: Uint32Array;
  /** The layer's part outside the canvas when the stroke started. */
  baseOutside: Outside | undefined;
  start: Point;
  last: Point;
  /** Shift-click with the pencil or the eraser: the last point painted, where a straight line starts. */
  lineFrom?: Point;
  /** Right button / secondary color. */
  secondary: boolean;
  options: ToolOptions;
  /** Most recent normalized stylus pressure for this gesture, from 0 to 1. */
  pressure?: number;
  /** True only after this pen has reported a value other than the no-pressure default (0.5). */
  pressureActive?: boolean;
  primaryColor: Color;
  secondaryColor: Color;
  palette: PaletteIndex;
  mirrorX: boolean;
  mirrorY: boolean;
  /**
   * Tile preview is on: painting wraps around the canvas edges, side by side (`rect`) or, with the
   * isometric grid, staggered (`iso`: past the diamond's edges, it lands in the diamond).
   */
  wrap: false | 'rect' | 'iso';
  /** The custom brush the Pencil paints with, if any. */
  customBrush: PixelBlock | null;
  /** The Nature Stamp preset the Stamp tool places, for this stroke. */
  natureStamp: NatureStampPreset | null;
  selection: Selection | null;
  /** Per-pixel marks, for tools that must affect each pixel once per stroke. */
  visited: Uint8Array;
  /** Points painted so far (pixel-perfect bookkeeping). */
  trail: Point[];
  /** Free scratch space for a tool. */
  scratch: Record<string, unknown>;
  /** Color of the flattened image at a point (for the picker). */
  sample(p: Point): Color;
  setColor(slot: 'primary' | 'secondary', color: Color): void;
  setSelection(selection: Selection | null): void;
}

export interface Tool {
  id: ToolId;
  /** Whether the tool writes to the active layer (and therefore needs an undo step). */
  editsPixels: boolean;
  /** Paints with the stroke colors, which then go to the recent colors. */
  paintsColor?: boolean;
  onDown(stroke: Stroke, p: Point, mods: Modifiers): void;
  onMove(stroke: Stroke, p: Point, mods: Modifiers): void;
  onUp?(stroke: Stroke): void;
}
