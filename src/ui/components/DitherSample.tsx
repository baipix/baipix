import { blue, green, red, toCss, type Color } from '../../engine/color';
import { ditherSecond, type DitherPattern } from '../../engine/dither';

const SIDE = 8;

/** Perceived lightness, 0 to 1. */
const lightness = (c: Color) => (0.299 * red(c) + 0.587 * green(c) + 0.114 * blue(c)) / 255;

/** Below this difference in lightness the two colors look alike, and the pattern would not show. */
const TOO_CLOSE = 0.15;

/** An 8×8 square of a dithering pattern, in the two colors a stroke would use. */
export function DitherSample({
  pattern,
  first,
  second,
}: {
  pattern: DitherPattern;
  first: Color;
  second: Color;
}) {
  // Two colors that look alike would show a plain square: then the pattern is drawn in the menu's
  // text color, on nothing.
  const readable = Math.abs(lightness(first) - lightness(second)) >= TOO_CLOSE;
  const firstFill = readable ? toCss(first) : 'transparent';
  const secondFill = readable ? toCss(second) : 'currentColor';
  const pixels = [];
  for (let y = 0; y < SIDE; y++) {
    for (let x = 0; x < SIDE; x++) {
      if (!ditherSecond(pattern, x, y)) continue;
      pixels.push(<rect key={y * SIDE + x} x={x} y={y} width={1} height={1} fill={secondFill} />);
    }
  }
  return (
    <svg
      className="dither-sample"
      width={16}
      height={16}
      viewBox={`0 0 ${SIDE} ${SIDE}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <rect width={SIDE} height={SIDE} fill={firstFill} />
      {pixels}
    </svg>
  );
}
