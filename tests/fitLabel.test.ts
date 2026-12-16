import { describe, expect, it } from 'vitest';
import { fitLabel } from '../src/ui/render/fitLabel';

// Every character is 10 wide, "…" too.
const ctx = { measureText: (text: string) => ({ width: [...text].length * 10 }) };

describe('fitLabel', () => {
  it('keeps a label that fits', () => {
    expect(fitLabel(ctx, 'frog', 40)).toBe('frog');
    expect(fitLabel(ctx, 'frog', 200)).toBe('frog');
  });

  it('cuts a long label with an ellipsis, within the width', () => {
    expect(fitLabel(ctx, 'features-hero', 120)).toBe('features-he…');
    expect(fitLabel(ctx, 'features-hero', 35)).toBe('fe…');
  });

  it('drops a space before the ellipsis', () => {
    expect(fitLabel(ctx, 'big boss', 50)).toBe('big…');
  });

  it('shows only the ellipsis, or nothing, when the board is tiny', () => {
    expect(fitLabel(ctx, 'frog', 10)).toBe('…');
    expect(fitLabel(ctx, 'frog', 9)).toBe('');
  });
});
