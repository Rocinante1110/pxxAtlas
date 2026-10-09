import { describe, it, expect } from 'vitest';
import { storyState, progressAt, segments } from './story';
describe('absolute reading progress', () => {
  it('clamps start, end and invalid values', () => {
    expect(storyState(-3).route).toBe(0); expect(storyState(5).route).toBe(1);
    expect(storyState(NaN).id).toBe('chapter');
  });
  it('has continuous route positions at all segment boundaries', () => {
    for (const s of segments.slice(1)) expect(Math.abs(storyState(s.start - 1e-8).route - storyState(s.start).route)).toBeLessThan(1e-6);
  });
  it('holds the same location throughout a photo stop', () => {
    for (const local of [0, .1, .5, .99]) expect(storyState(progressAt('stop', local)).route).toBe(.56);
  });
  it('restores state identically after reverse and fast scrolling', () => {
    const saved = storyState(.37); for (const p of [.9, 1, .65, .2]) storyState(p);
    expect(storyState(.37)).toEqual(saved);
  });
  it('preserves segment and relative progress when layout is remeasured', () => {
    for (const p of [.04, .25, .62, .96]) { const state = storyState(p); expect(progressAt(state.id, state.local)).toBeCloseTo(p); }
  });
});
