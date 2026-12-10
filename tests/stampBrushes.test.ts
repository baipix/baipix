import { describe, expect, it } from 'vitest';
import { getNatureStampPreset, NATURE_STAMP_PRESETS, STAMP_COLLECTIONS } from '../src/engine/stampBrushes';

describe('nature stamp presets', () => {
  it('provides the grass presets', () => {
    expect(NATURE_STAMP_PRESETS.map((preset) => preset.id)).toEqual([
      'grassTufts',
      'grassBlades',
      'tallGrass',
      'bushes',
      'meadowFlowers',
      'dryGrass',
      'grassTangle',
      'grassBlocks',
      'lawn',
      'windGrass',
      'grassEdge',
      'outlinedTufts',
      'greenLeaves',
      'autumnLeaves',
      'mapleLeaves',
      'ivy',
      'ferns',
      'fallenLeaves',
      'outlinedLeaves',
      'sprouts',
      'smallLeaves',
      'clovers',
      'dayClouds',
      'duskClouds',
      'outlinedClouds',
      'flatClouds',
      'cuteClouds',
      'smallClouds',
      'softStones',
      'outlinedStones',
      'grayStones',
      'darkPebbles',
      'grassyRocks',
    ]);
  });

  it('provides multiple valid variants for every category', () => {
    for (const preset of NATURE_STAMP_PRESETS) {
      expect(preset.labelKey).toBe(`stamp.${preset.id}`);
      expect(preset.variants.length).toBeGreaterThan(1);

      for (const variant of preset.variants) {
        expect(variant.width).toBeGreaterThan(0);
        expect(variant.height).toBeGreaterThan(0);
        expect(variant.pixels).toHaveLength(variant.width * variant.height);

        expect([...variant.pixels].some((pixel) => pixel !== 0)).toBe(true);
      }
    }
  });

  it('retrieves presets by ID', () => {
    expect(getNatureStampPreset('grassTufts')).toBe(NATURE_STAMP_PRESETS[0]);
    expect(getNatureStampPreset('dryGrass')).toBe(NATURE_STAMP_PRESETS[5]);
  });

  it('never flips grass upside down', () => {
    const grass = NATURE_STAMP_PRESETS.filter((preset) => /grass|lawn|bushes|meadow/i.test(preset.id));

    for (const preset of grass) {
      expect(preset.allowVerticalFlip).toBe(false);
    }
  });

  it('lets loose leaves fall any way, but keeps plants upright', () => {
    expect(getNatureStampPreset('fallenLeaves')?.allowVerticalFlip).toBe(true);
    expect(getNatureStampPreset('sprouts')?.allowVerticalFlip).toBe(false);
    expect(getNatureStampPreset('ferns')?.allowVerticalFlip).toBe(false);
  });

  it('keeps the light on top of stones', () => {
    for (const id of ['softStones', 'outlinedStones', 'grayStones', 'darkPebbles', 'grassyRocks'] as const) {
      expect(getNatureStampPreset(id)?.allowVerticalFlip).toBe(false);
    }
  });

  it('never turns clouds upside down', () => {
    for (const preset of NATURE_STAMP_PRESETS.filter((p) => p.id.endsWith('Clouds'))) {
      expect(preset.allowVerticalFlip).toBe(false);
    }
  });

  it('keeps windswept grass leaning one way', () => {
    expect(getNatureStampPreset('windGrass')?.allowHorizontalFlip).toBe(false);
  });

  it('keeps the grass edge in a straight line', () => {
    expect(getNatureStampPreset('grassEdge')?.jitter).toBe(0);
  });

  it('shifts stamps by a small amount', () => {
    for (const preset of NATURE_STAMP_PRESETS) {
      expect(preset.jitter).toBeGreaterThanOrEqual(0);
      expect(preset.jitter).toBeLessThanOrEqual(2);
    }
  });

  it('sorts every preset into one category of the Nature collection, in order', () => {
    const nature = STAMP_COLLECTIONS.find((c) => c.id === 'nature')!;
    expect(nature.categories.map((c) => c.id)).toEqual(['grass', 'leaves', 'clouds', 'stones']);
    expect(nature.categories.flatMap((c) => c.presets)).toEqual([...NATURE_STAMP_PRESETS]);
    expect(nature.categories.every((c) => c.presets.length > 0)).toBe(true);
  });
});
