export const segments = [
  { id: 'chapter', start: 0, end: .18, routeStart: 0, routeEnd: 0 },
  { id: 'travel', start: .18, end: .46, routeStart: 0, routeEnd: .56 },
  { id: 'stop', start: .46, end: .80, routeStart: .56, routeEnd: .56 },
  { id: 'depart', start: .80, end: 1, routeStart: .56, routeEnd: 1 },
] as const;
export type SegmentId = typeof segments[number]['id'];
export const clamp = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0));
export function storyState(progress: number) {
  const p = clamp(progress);
  const index = Math.max(0, segments.findIndex((s, i) => p < s.end || i === segments.length - 1));
  const segment = segments[index];
  const local = clamp((p - segment.start) / (segment.end - segment.start));
  return { id: segment.id, index, local, progress: p, route: segment.routeStart + (segment.routeEnd - segment.routeStart) * local };
}
export function progressAt(id: SegmentId, local: number) {
  const segment = segments.find(s => s.id === id) ?? segments[0];
  return segment.start + clamp(local) * (segment.end - segment.start);
}
