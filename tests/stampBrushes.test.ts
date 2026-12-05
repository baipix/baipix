import { describe, expect, it } from 'vitest';
import { getNatureStampPreset, NATURE_STAMP_PRESETS } from '../src/engine/stampBrushes';

describe('nature stamp presets', () => {
  it('provides four independent built-in categories', () => {
    expect(NATURE_STAMP_PRESETS.map((preset) => preset.id)).toEqual(['grass', 'leaves', 'stones', 'clouds']);
  });

  it('provides multiple valid variants for every category', () => {
    for (const preset of NATURE_STAMP_PRESETS) {
      expect(preset.labelKey).toBe(`stamp.${preset.id}`);
      expect(preset.variants.length).toBeGreaterThan(1);

      for (const variant of preset.variants) {
        expect(variant.width).toBeGreaterThan(0);
        expect(variant.height).toBeGreaterThan(0);
        expect(variant.pixels).toHaveLength(variant.width * variant.height);

        // Each stamp must contain visible pixels and transparent background.
        expect([...variant.pixels].some((pixel) => pixel !== 0)).toBe(true);
        expect(variant.pixels).toContain(0);
      }
    }
  });

  it('retrieves presets by ID', () => {
    expect(getNatureStampPreset('grass')).toBe(NATURE_STAMP_PRESETS[0]);
    expect(getNatureStampPreset('clouds')).toBe(NATURE_STAMP_PRESETS[3]);
  });

  it('configures vertical flipping per preset', () => {
    expect(NATURE_STAMP_PRESETS.map(({ id, allowVerticalFlip }) => [id, allowVerticalFlip])).toEqual([
      ['grass', false],
      ['leaves', true],
      ['stones', true],
      ['clouds', false],
    ]);
  });
});
