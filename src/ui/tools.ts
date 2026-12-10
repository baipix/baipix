import type { ToolId } from '../engine/tools';
import type { MessageKey } from '../i18n';
import type { IconName } from './icons';

export interface ToolMeta {
  id: ToolId;
  icon: IconName;
  label: MessageKey;
  /** Single-key shortcut, or '' for tools reached from a menu only. */
  shortcut: string;
}

/** Shape tools share one toolbar button with a menu. */
export const SHAPES: ToolMeta[] = [
  { id: 'line', icon: 'line', label: 'tool.line', shortcut: 'L' },
  { id: 'rect', icon: 'rect', label: 'tool.rect', shortcut: 'R' },
  { id: 'roundRect', icon: 'roundRect', label: 'tool.roundRect', shortcut: '' },
  { id: 'ellipse', icon: 'ellipse', label: 'tool.ellipse', shortcut: 'C' },
  { id: 'triangle', icon: 'triangle', label: 'tool.triangle', shortcut: '' },
  { id: 'star', icon: 'star', label: 'tool.star', shortcut: '' },
  { id: 'heart', icon: 'heart', label: 'tool.heart', shortcut: '' },
  { id: 'polygon', icon: 'polygon', label: 'tool.polygon', shortcut: '' },
  { id: 'box', icon: 'box', label: 'tool.box', shortcut: '' },
  { id: 'cylinder', icon: 'cylinder', label: 'tool.cylinder', shortcut: '' },
  { id: 'pyramid', icon: 'pyramid', label: 'tool.pyramid', shortcut: '' },
  { id: 'ramp', icon: 'ramp', label: 'tool.ramp', shortcut: '' },
];
export const SHAPE_IDS: ToolId[] = SHAPES.map((s) => s.id);

/** Selection tools share one toolbar button with a menu, like the shapes. */
export const SELECTS: ToolMeta[] = [
  { id: 'select', icon: 'select', label: 'tool.select', shortcut: 'M' },
  { id: 'lassoSelect', icon: 'lassoSelect', label: 'tool.lassoSelect', shortcut: 'Q' },
  { id: 'wand', icon: 'wand', label: 'tool.wand', shortcut: 'Y' },
];

/** Tools that fill: the paint bucket, and the gradient. */
export const FILLS: ToolMeta[] = [
  { id: 'bucket', icon: 'bucket', label: 'tool.bucket', shortcut: 'G' },
  { id: 'gradient', icon: 'gradient', label: 'tool.gradient', shortcut: 'D' },
];

/** Shade and lighten: the same tool, one way or the other along the palette. */
export const SHADING: ToolMeta[] = [
  { id: 'shade', icon: 'shade', label: 'tool.shade', shortcut: 'S' },
  { id: 'lighten', icon: 'lighten', label: 'tool.lighten', shortcut: 'O' },
];

/** Tools that rework what's drawn without new colors. */
export const REWORK: ToolMeta[] = [
  { id: 'blur', icon: 'blur', label: 'tool.blur', shortcut: 'F' },
  { id: 'jumble', icon: 'jumble', label: 'tool.jumble', shortcut: 'J' },
  { id: 'liquify', icon: 'liquify', label: 'tool.liquify', shortcut: 'W' },
];

/** What each family's menu button is called, by its first tool. */
export const FAMILY_LABELS = {
  select: 'toolbar.selections',
  bucket: 'toolbar.fills',
  line: 'toolbar.shapes',
  shade: 'toolbar.shading',
  blur: 'toolbar.rework',
} as const satisfies Partial<Record<ToolId, MessageKey>>;

/**
 * Toolbar layout: groups are separated by a divider. A list inside a group (a family of tools)
 * renders as a single button with a menu, which shows the last tool used of the family.
 */
export const TOOL_GROUPS: (ToolMeta | ToolMeta[])[][] = [
  [
    { id: 'move', icon: 'move', label: 'tool.move', shortcut: 'V' },
    SELECTS,
    { id: 'hand', icon: 'hand', label: 'tool.hand', shortcut: 'H' },
    { id: 'board', icon: 'board', label: 'tool.board', shortcut: 'A' },
  ],
  [
    { id: 'pencil', icon: 'pencil', label: 'tool.pencil', shortcut: 'B' },
    { id: 'lassoFill', icon: 'lassoFill', label: 'tool.lassoFill', shortcut: 'K' },
    { id: 'eraser', icon: 'eraser', label: 'tool.eraser', shortcut: 'E' },
    FILLS,
  ],
  [SHAPES],
  [
    SHADING,
    REWORK,
    { id: 'spray', icon: 'spray', label: 'tool.spray', shortcut: 'P' },
    { id: 'stamp', icon: 'stamp', label: 'tool.stamp', shortcut: 'N' },
    { id: 'picker', icon: 'picker', label: 'tool.picker', shortcut: 'I' },
  ],
];

export const TOOL_LIST: ToolMeta[] = TOOL_GROUPS.flat(2);

/** A phone's toolbar has room for a few tools: these stay on it, the others are in a sheet. */
export const MOBILE_PINNED_TOOLS: ToolId[] = ['pencil', 'eraser', 'bucket', 'select'];

/** The sheet with every tool, on a phone: by what they're for, each with its name. */
export const MOBILE_TOOL_GROUPS: { label: MessageKey; tools: ToolId[] }[] = [
  { label: 'mobile.selectAndMove', tools: ['move', 'select', 'lassoSelect', 'wand', 'hand', 'board'] },
  {
    label: 'mobile.draw',
    tools: ['pencil', 'lassoFill', 'eraser', 'bucket', 'gradient', 'picker', 'spray', 'stamp'],
  },
  { label: 'toolbar.shapes', tools: SHAPE_IDS },
  { label: 'mobile.shadeAndRework', tools: ['shade', 'lighten', 'blur', 'jumble', 'liquify'] },
];
export const toolMeta = (id: ToolId): ToolMeta => TOOL_LIST.find((t) => t.id === id)!;

/** Tools that show a brush footprint under the cursor. */
export const BRUSH_TOOLS: ToolId[] = [
  'pencil',
  'lassoFill',
  'eraser',
  ...SHAPE_IDS,
  'shade',
  'lighten',
  'blur',
  'spray',
  'jumble',
  'liquify',
];
