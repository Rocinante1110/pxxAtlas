import { describe, expect, it } from 'vitest';
import { followProgress, routePoint, cameraZoom, containedImageBounds, crossingWeight } from './motion';
import type { Coordinate } from './journey';

describe('photo connector anchor', () => {
  it('excludes horizontal and vertical contain gutters', () => {
    expect(containedImageBounds({ left: 100, top: 50, width: 500, height: 600 }, 400, 800)).toEqual({ left: 200, top: 50, width: 300, height: 600, right: 500, bottom: 650 });
    expect(containedImageBounds({ left: 100, top: 50, width: 600, height: 500 }, 800, 400)).toEqual({ left: 100, top: 150, width: 600, height: 300, right: 700, bottom: 450 });
  });
});

describe('map following', () => {
  it('widens the Duku view continuously and releases it by Kuqa without affecting other stages', () => {
    expect(crossingWeight(5 / 8, 9, 6)).toBe(0);
    expect(crossingWeight(6 / 8, 9, 6)).toBe(1);
    expect(crossingWeight(6.5 / 8, 9, 6)).toBeLessThan(1);
    expect(crossingWeight(7 / 8, 9, 6)).toBe(0);
    expect(crossingWeight(.5, 9, -1)).toBe(0);
    for (const phase of [5.5, 6, 6.18, 7]) {
      expect(crossingWeight((phase - 1e-7) / 8, 9, 6)).toBeCloseTo(crossingWeight((phase + 1e-7) / 8, 9, 6), 6);
    }
  });
  it('zooms out between stops and approaches each stop continuously', () => {
    expect(cameraZoom(0, 7)).toBeCloseTo(2.15);
    expect(cameraZoom(.5 / 6, 7)).toBeCloseTo(1.55);
    expect(cameraZoom(1 / 6, 7)).toBeCloseTo(2.15);
    expect(cameraZoom(1 / 6 - 1e-7, 7)).toBeCloseTo(cameraZoom(1 / 6 + 1e-7, 7), 10);
  });
  it('has the same response at 30, 60 and 120 Hz', () => {
    const advance = (hz: number) => {
      let value = 0;
      for (let i = 0; i < hz; i++) value = followProgress(value, 1, 1000 / hz);
      return value;
    };
    expect(advance(30)).toBeCloseTo(advance(120), 10);
    expect(advance(60)).toBeCloseTo(advance(120), 10);
  });
  it('reverses without overshoot and settles so animation can stop', () => {
    let value = .8;
    for (let i = 0; i < 200; i++) {
      const next = followProgress(value, .2, 16);
      expect(next).toBeGreaterThanOrEqual(.2);
      expect(next).toBeLessThanOrEqual(value);
      value = next;
    }
    expect(value).toBe(.2);
    expect(followProgress(.2, .9, 0)).toBe(.2);
  });
});

describe('bounded route curve', () => {
  const points: Coordinate[] = [[0, 0], [2, 4], [3, 2], [8, 3]];
  it('visits every stop and clamps the ends', () => {
    points.forEach((point, i) => expect(routePoint(points, i / 3)).toEqual(point));
    expect(routePoint(points, -1)).toEqual(points[0]);
    expect(routePoint(points, 2)).toEqual(points[3]);
  });
  it('never bulges outside a segment and has continuous tangents at joins', () => {
    for (let segment = 0; segment < 3; segment++) {
      for (let step = 0; step <= 100; step++) {
        const p = routePoint(points, (segment + step / 100) / 3);
        for (const axis of [0, 1]) {
          expect(p[axis]).toBeGreaterThanOrEqual(Math.min(points[segment][axis], points[segment + 1][axis]) - 1e-10);
          expect(p[axis]).toBeLessThanOrEqual(Math.max(points[segment][axis], points[segment + 1][axis]) + 1e-10);
        }
      }
    }
    const epsilon = 1e-6;
    for (const join of [1 / 3, 2 / 3]) {
      const left = routePoint(points, join - epsilon); const middle = routePoint(points, join); const right = routePoint(points, join + epsilon);
      for (const axis of [0, 1]) expect((middle[axis] - left[axis]) / epsilon).toBeCloseTo((right[axis] - middle[axis]) / epsilon, 3);
    }
  });
});
