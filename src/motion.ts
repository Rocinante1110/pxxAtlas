import { bounded } from './journey';
import type { Coordinate } from './journey';

/** Time-based following, independent of display refresh rate. */
export function followProgress(current: number, target: number, elapsedMs: number) {
  const next = current + (target - current) * (1 - Math.exp(-Math.max(0, elapsedMs) / 180));
  return Math.abs(next - target) < .00001 ? target : next;
}

/** Ease out to see the connecting region, then approach the next stop. */
export function cameraZoom(progress: number, count: number) {
  const phase = bounded(progress) * Math.max(0, count - 1);
  return 1.55 + .6 * Math.cos(Math.PI * (phase % 1)) ** 2;
}

/** Hold a wider Tian Shan view, then release it smoothly as Kuqa approaches. */
export function crossingWeight(progress: number, count: number, crossing: number) {
  if (crossing < 1 || crossing >= count - 1) return 0;
  const phase = bounded(progress) * (count - 1) - crossing;
  const smooth = (t: number) => { const x = bounded(t); return x * x * (3 - 2 * x); };
  return phase < 0 ? smooth((phase + .5) / .5) : 1 - smooth((phase - .18) / .82);
}

/** Painted bounds for centered object-fit: contain, excluding letterbox gutters. */
export function containedImageBounds(box: { left: number; top: number; width: number; height: number }, naturalWidth: number, naturalHeight: number) {
  if (naturalWidth <= 0 || naturalHeight <= 0) return { ...box, right: box.left + box.width, bottom: box.top + box.height };
  const scale = Math.min(box.width / naturalWidth, box.height / naturalHeight);
  const width = naturalWidth * scale; const height = naturalHeight * scale;
  const left = box.left + (box.width - width) / 2; const top = box.top + (box.height - height) / 2;
  return { left, top, width, height, right: left + width, bottom: top + height };
}

function tangent(previous: number, current: number, next: number) {
  const a = current - previous; const b = next - current;
  return a * b <= 0 ? 0 : 2 * a * b / (a + b);
}

/** Shape-preserving Hermite curve: continuous tangents, no overshoot beyond stops. */
export function routePoint(points: Coordinate[], progress: number): Coordinate {
  if (points.length < 2) return points[0] ?? [0, 0];
  const position = bounded(progress) * (points.length - 1);
  const i = Math.min(Math.floor(position), points.length - 2); const t = position - i;
  const a = points[i]; const b = points[i + 1];
  return [0, 1].map(axis => {
    const m0 = i ? tangent(points[i - 1][axis], a[axis], b[axis]) : b[axis] - a[axis];
    const m1 = i + 2 < points.length ? tangent(a[axis], b[axis], points[i + 2][axis]) : b[axis] - a[axis];
    return (2*t*t*t - 3*t*t + 1)*a[axis] + (t*t*t - 2*t*t + t)*m0 + (-2*t*t*t + 3*t*t)*b[axis] + (t*t*t - t*t)*m1;
  }) as Coordinate;
}
