// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { MapMemories, photoMemory } from './map-memories';
import type { Chapter, JourneyPhoto } from './journey';

const chapter: Chapter = { id: 'kurdening', title: '库尔德宁', center: [82.98,43.07], date: '', subtitle: '', photos: [], locationPrecision: 'chapter' };
const photo = (id: string, gps: JourneyPhoto['gps'] = null): JourneyPhoto => ({ id, gps, src: '', width: 1, height: 1, alt: '', caption: '', locationBasis: '', role: 'photo' });
afterEach(() => { vi.restoreAllMocks(); });

it('uses only curated photos and distinguishes approximate rainbow location from chapter stories', () => {
  expect(photoMemory(chapter, photo('P036'))?.coordinate).toEqual(chapter.center);
  expect(photoMemory(chapter, photo('kurdening-roadside-help'))?.basis).toContain('景区故事');
  expect(photoMemory(chapter, photo('xiata-double-rainbow', [81.427,42.95]))).toMatchObject({ coordinate: [81.427,42.95], basis: expect.stringContaining('范围示意') });
  expect(photoMemory(chapter, photo('kurdening-mountain-road'))).toBeNull();
  expect(photoMemory(chapter)).toBeNull();
});

it('plays rainbow once, cancels horse motion when leaving, and shows static symbols with reduced motion', () => {
  const cancel = vi.fn();
  const animate = vi.fn(() => ({ cancel }));
  const original = Object.getOwnPropertyDescriptor(Element.prototype, 'animate');
  Object.defineProperty(Element.prototype, 'animate', { configurable: true, value: animate });
  try {
    const layer = new MapMemories();
    const rainbow = photoMemory(chapter, photo('xiata-double-rainbow'));
    layer.update(rainbow, [300,200], true, false);
    expect(animate).toHaveBeenCalledTimes(2);
    layer.update(null, null, false, false);
    expect(layer.node.getAttribute('aria-hidden')).toBe('true');
    layer.update(rainbow, [300,200], true, false);
    expect(animate).toHaveBeenCalledTimes(2);
    layer.update(photoMemory(chapter, photo('P036')), [300,200], true, false);
    expect(animate).toHaveBeenCalledTimes(3);
    layer.update(photoMemory(chapter, photo('P036')), [300,200], true, true);
    expect(cancel).toHaveBeenCalledTimes(3);
    layer.update(photoMemory(chapter, photo('kurdening-roadside-help')), [300,200], true, true);
    expect(animate).toHaveBeenCalledTimes(3);
    expect(layer.node.textContent).toContain('路上的小插曲');
    expect(layer.node.style.opacity).toBe('1');
  } finally {
    if (original) Object.defineProperty(Element.prototype, 'animate', original);
    else Reflect.deleteProperty(Element.prototype, 'animate');
  }
});
