import type { ComponentType, SVGProps } from 'react';
import {
  AlignCenterHorizontal,
  BookOpen,
  Bug,
  Languages,
  CodeXml,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  ArrowDownToLine,
  ArrowUpRight,
  ArrowLeft,
  ArrowUpDown,
  ArrowLeftRight,
  ClipboardPaste,
  Blend,
  Box,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Circle,
  Component,
  Copy,
  Crop,
  Cylinder,
  Diamond,
  Download,
  Droplet,
  Ellipsis,
  Eraser,
  Eye,
  EyeOff,
  Film,
  Ghost,
  FlipHorizontal2,
  FlipVertical2,
  Folder,
  FolderPlus,
  Frame,
  Grid3x3,
  Grid2x2,
  LayoutGrid,
  LayoutList,
  Hand,
  Heart,
  Hexagon,
  Image,
  Info,
  Lasso,
  LassoSelect,
  Layers,
  Lock,
  LockOpen,
  Menu,
  Minus,
  Moon,
  MousePointer2,
  PaintBucket,
  Palette,
  PanelLeft,
  Pause,
  Pencil,
  Pipette,
  Play,
  Plus,
  Pyramid,
  Redo2,
  Repeat,
  RotateCcw,
  RotateCw,
  Search,
  Shuffle,
  SkipBack,
  Slash,
  Sparkles,
  SlidersHorizontal,
  SprayCan,
  Stamp,
  SquareSplitHorizontal,
  SquareSplitVertical,
  SquareDashed,
  SquarePlus,
  Star,
  Sun,
  Trash2,
  Upload,
  Triangle,
  Undo2,
  Unlink,
  Wand,
  Waves,
  X,
} from 'lucide-react';

/** An icon: a 24×24 line drawing in the current color, its stroke width given by `Icon`. */
type Glyph = ComponentType<SVGProps<SVGSVGElement>>;

/** An icon drawn here, in Lucide's style: 24×24, round line ends, no fill. */
function drawn(children: JSX.Element): Glyph {
  return (props) => (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      {children}
    </svg>
  );
}

/** A network's own mark: a filled 24×24 path in the current color, with no stroke. */
function brand(d: string): Glyph {
  return (props) => (
    <svg viewBox="0 0 24 24" {...props} fill="currentColor" stroke="none">
      <path d={d} />
    </svg>
  );
}

const GitHubMark = brand(
  'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12',
);
const BlueskyMark = brand(
  'M12 10.8c-1.087-2.114-4.046-6.053-6.798-7.995C2.566.944 1.561 1.266.902 1.565.139 1.908 0 3.08 0 3.768c0 .69.378 5.65.624 6.479.815 2.736 3.713 3.66 6.383 3.364.136-.02.275-.039.415-.056-.138.022-.276.04-.415.056-3.912.58-7.387 2.005-2.83 7.078 5.013 5.19 6.87-1.113 7.823-4.308.953 3.195 2.05 9.271 7.733 4.308 4.267-4.308 1.172-6.498-2.74-7.078a8.741 8.741 0 0 1-.415-.056c.14.017.279.036.415.056 2.67.297 5.568-.628 6.383-3.364.246-.828.624-5.79.624-6.478 0-.69-.139-1.861-.902-2.206-.659-.298-1.664-.62-4.3 1.24C16.046 4.748 13.087 8.687 12 10.8Z',
);
const XMark = brand(
  'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z',
);

// Lucide's square has rounded corners: the rectangle tool gets a sharp one, the rounded one rounder.
const Rect = drawn(<rect x="3" y="3" width="18" height="18" />);
const RoundRect = drawn(<rect x="3" y="3" width="18" height="18" rx="6" />);
// Help: a question mark on its own, the button around it is its frame.
const QuestionMark = drawn(
  <>
    <path d="M8 8.5a4 4 0 1 1 5.6 3.66c-.98.43-1.6 1.2-1.6 2.24V15" />
    <path d="M12 19.5h.01" />
  </>,
);
// Stairs and ramps: steps climbing to the right.
const Ramp = drawn(<path d="M3 20h5v-5h5v-5h5V5h3" />);
/** A rectangle slanted into a parallelogram: skew. */
const Skew = drawn(<path d="M8 5h13l-5 14H3z" />);

/** Interface icons, from Lucide (ISC, https://lucide.dev) plus a few drawn here in the same style. */
export const ICONS = {
  // Components, like Figma's: four diamonds for a master, one for an instance.
  component: Component,
  instance: Diamond,
  detach: Unlink,
  repeat: Grid2x2,
  gradient: Blend,
  move: MousePointer2,
  hand: Hand,
  select: SquareDashed,
  pencil: Pencil,
  eraser: Eraser,
  bucket: PaintBucket,
  line: Slash,
  rect: Rect,
  roundRect: RoundRect,
  ellipse: Circle,
  triangle: Triangle,
  star: Star,
  heart: Heart,
  polygon: Hexagon,
  box: Box,
  board: Frame,
  cylinder: Cylinder,
  pyramid: Pyramid,
  ramp: Ramp,
  shade: Moon,
  lighten: Sun,
  spray: SprayCan,
  stamp: Stamp,
  lassoFill: Lasso,
  lassoSelect: LassoSelect,
  wand: Wand,
  jumble: Shuffle,
  liquify: Waves,
  blur: Droplet,
  picker: Pipette,
  undo: Undo2,
  redo: Redo2,
  plus: Plus,
  frameEmpty: SquarePlus,
  minus: Minus,
  trash: Trash2,
  eye: Eye,
  eyeOff: EyeOff,
  lock: Lock,
  unlock: LockOpen,
  up: ChevronUp,
  down: ChevronDown,
  caret: ChevronDown,
  chevronLeft: ChevronLeft,
  chevronRight: ChevronRight,
  folder: Folder,
  folderPlus: FolderPlus,
  duplicate: Copy,
  paste: ClipboardPaste,
  merge: ArrowDownToLine,
  more: Ellipsis,
  swap: ArrowLeftRight,
  back: ArrowLeft,
  news: Sparkles,
  /** A link that opens another page, in a new tab. */
  external: ArrowUpRight,
  grid: Grid3x3,
  sort: ArrowUpDown,
  gridView: LayoutGrid,
  list: LayoutList,
  menu: Menu,
  layers: Layers,
  panel: SlidersHorizontal,
  panelLeft: PanelLeft,
  close: X,
  info: Info,
  help: QuestionMark,
  docs: BookOpen,
  bug: Bug,
  language: Languages,
  search: Search,
  rotate: RotateCw,
  skew: Skew,
  rotateLeft: RotateCcw,
  timeline: Film,
  play: Play,
  pause: Pause,
  first: SkipBack,
  onion: Ghost,
  loop: Repeat,
  tint: Palette,
  // Named by what moves: the drawing against the left edge, centered across, and so on.
  alignLeft: AlignStartVertical,
  alignCenterX: AlignCenterVertical,
  alignRight: AlignEndVertical,
  alignTop: AlignStartHorizontal,
  alignCenterY: AlignCenterHorizontal,
  alignBottom: AlignEndHorizontal,
  flipH: FlipHorizontal2,
  flipV: FlipVertical2,
  // Symmetry: the square split down the middle (left-right), or across it (top-bottom).
  mirrorX: SquareSplitHorizontal,
  mirrorY: SquareSplitVertical,
  image: Image,
  crop: Crop,
  download: Download,
  upload: Upload,
  code: CodeXml,
  github: GitHubMark,
  bluesky: BlueskyMark,
  x: XMark,
} satisfies Record<string, Glyph>;

export type IconName = keyof typeof ICONS | 'logo';

/**
 * The Baipix logo: a pixel escaping a 2×2 block, on an 8×8 grid (3×3 squares). Drawn in the text
 * color, so it is black on light and white on dark.
 */
export const LOGO = {
  width: 8,
  height: 8,
  /** The block, then the pixel escaping it (its own path, so it can hop). */
  d: 'M0 2h3v6H0zM3 5h3v3H3z',
  pixel: 'M5 0h3v3H5z',
};
