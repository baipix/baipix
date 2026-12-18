/** Anything that can measure text, like a canvas 2D context. */
interface TextMeasurer {
  measureText(text: string): { width: number };
}

const ELLIPSIS = '…';

/**
 * Shortens a label to fit a width, with "…" at the end, like a frame's name in Figma.
 * Returns the label as it is when it fits, and an empty string when even "…" doesn't.
 */
export function fitLabel(ctx: TextMeasurer, label: string, maxWidth: number): string {
  if (ctx.measureText(label).width <= maxWidth) {
    return label;
  }
  if (ctx.measureText(ELLIPSIS).width > maxWidth) {
    return '';
  }
  // The longest start of the label that fits with "…" after it.
  let fits = 0;
  let tooLong = label.length;
  while (tooLong - fits > 1) {
    const middle = Math.floor((fits + tooLong) / 2);
    if (ctx.measureText(label.slice(0, middle).trimEnd() + ELLIPSIS).width <= maxWidth) {
      fits = middle;
    } else {
      tooLong = middle;
    }
  }
  return label.slice(0, fits).trimEnd() + ELLIPSIS;
}
