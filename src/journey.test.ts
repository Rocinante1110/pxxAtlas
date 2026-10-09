import { describe, it, expect } from 'vitest';
import { readingPosition, cameraProgress, canonicalChapterId } from './journey';

describe('natural document reading', () => {
  const bounds = [{ top: 300, height: 500 }, { top: 800, height: 1200 }, { top: 2000, height: 400 }];
  it('uses real variable-height sections and clamps before/after story', () => {
    expect(readingPosition(bounds, 0)).toEqual({ index: 0, local: 0 });
    expect(readingPosition(bounds, 1400)).toEqual({ index: 1, local: .5 });
    expect(readingPosition(bounds, 3000)).toEqual({ index: 2, local: 1 });
  });
  it('selects the next section at an exact boundary, including reverse scrolling', () => {
    expect(readingPosition(bounds, 800).index).toBe(1);
    expect(readingPosition(bounds, 799).index).toBe(0);
  });
  it('keeps a gentle drift near the chapter before departing smoothly', () => {
    expect(cameraProgress(0, .25, 8)).toBeGreaterThan(0);
    expect(cameraProgress(0, .5, 8)).toBeGreaterThan(cameraProgress(0, .25, 8));
    expect(cameraProgress(0, .75, 8)).toBeLessThan(.1 / 7);
    expect(cameraProgress(0, 1, 8)).toBeCloseTo(1 / 7);
    expect(cameraProgress(7, 1, 8)).toBe(1);
    expect(cameraProgress(0, 1, 1)).toBe(0);
  });
  it('keeps camera progress continuous and reversible across a chapter boundary', () => {
    expect(cameraProgress(2, 1, 8)).toBe(cameraProgress(3, 0, 8));
    expect(cameraProgress(3, .2, 8)).toBeGreaterThan(cameraProgress(2, .8, 8));
  });
});

describe('chapter bookmarks', () => {
  it('resolves both former final chapters to the merged ending', () => {
    expect(canonicalChapterId('kuqa')).toBe('epilogue');
    expect(canonicalChapterId('bosten')).toBe('epilogue');
    expect(canonicalChapterId('kalajun')).toBe('kalajun');
    expect(canonicalChapterId('top')).toBe('top');
  });
});
