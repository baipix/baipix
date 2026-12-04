export interface SpriteSheetLayoutOptions {
  /** Transparent spacing in pixels between adjacent cells (default 0). */
  spacing?: number;
  /** Transparent outer margin in pixels around the sheet (default 0). */
  padding?: number;
  /** Pad final sheet dimensions up to the next power of two (default false). */
  powerOfTwo?: boolean;
}

/** Returns the smallest power of two >= `n` (for positive integers). */
export function nextPowerOfTwo(n: number): number {
  if (!Number.isInteger(n) || n < 1) {
    throw new RangeError('Power-of-two target must be a positive integer.');
  }
  let p = 1;
  while (p < n) p *= 2;
  return p;
}

/** Round exported dimensions, not document pixels, so scaling and gaps preserve powers of two. */
export function spriteSheetOutputSize(width: number, height: number, powerOfTwo: boolean) {
  return powerOfTwo
    ? { width: nextPowerOfTwo(width), height: nextPowerOfTwo(height) }
    : { width, height };
}

/**
 * Calculates the grid layout and total dimensions of a sprite sheet.
 * `columns` sets the number of items per row; when null, all items are placed in one row.
 * The number of columns never exceeds `count`. `width` and `height` are the dimensions
 * of each item in document pixels.
 */
export function spriteSheetGrid(
  count: number,
  columns: number | null,
  width: number,
  height: number,
  options: SpriteSheetLayoutOptions = {},
) {
  if (!Number.isInteger(count) || count < 1) {
    throw new RangeError('A sprite sheet must contain at least one item.');
  }

  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new RangeError('Sprite sheet dimensions must be positive integers.');
  }

  if (columns !== null && (!Number.isInteger(columns) || columns < 1)) {
    throw new RangeError('Columns must be a positive integer.');
  }

  const spacing = options.spacing ?? 0;
  const padding = options.padding ?? 0;
  if (!Number.isInteger(spacing) || spacing < 0) {
    throw new RangeError('Sprite sheet spacing must be a non-negative integer.');
  }
  if (!Number.isInteger(padding) || padding < 0) {
    throw new RangeError('Sprite sheet padding must be a non-negative integer.');
  }

  const cols = Math.min(columns ?? count, count);
  const rows = Math.ceil(count / cols);
  const contentWidth = padding * 2 + width * cols + spacing * Math.max(0, cols - 1);
  const contentHeight = padding * 2 + height * rows + spacing * Math.max(0, rows - 1);

  return {
    columns: cols,
    rows,
    width: options.powerOfTwo ? nextPowerOfTwo(contentWidth) : contentWidth,
    height: options.powerOfTwo ? nextPowerOfTwo(contentHeight) : contentHeight,
  };
}

/**
 * Places equally sized pixel buffers on a grid, left to right and top to bottom.
 * Cells left after the last item, spacing, padding, and power-of-two slack remain transparent.
 */
export function composeSpriteSheet(
  items: readonly Uint32Array[],
  width: number,
  height: number,
  columns: number | null = null,
  options: SpriteSheetLayoutOptions = {},
) {
  const grid = spriteSheetGrid(items.length, columns, width, height, options);
  const itemSize = width * height;
  const spacing = options.spacing ?? 0;
  const padding = options.padding ?? 0;

  if (items.some((pixels) => pixels.length !== itemSize)) {
    throw new RangeError('Sprite sheet item pixel buffer does not match document dimensions.');
  }

  const pixels = new Uint32Array(grid.width * grid.height);

  items.forEach((item, index) => {
    const left = padding + (index % grid.columns) * (width + spacing);
    const top = padding + Math.floor(index / grid.columns) * (height + spacing);

    for (let y = 0; y < height; y++) {
      pixels.set(item.subarray(y * width, (y + 1) * width), (top + y) * grid.width + left);
    }
  });

  return {
    pixels,
    ...grid,
  };
}
