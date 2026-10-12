// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { installEntrances } from './entrance';

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
it('fades selected accents once, leaves prose alone, and respects reduced motion', () => {
  let callback: IntersectionObserverCallback = () => {};
  const observe = vi.fn(); const unobserve = vi.fn();
  vi.stubGlobal('IntersectionObserver', class {
    constructor(cb: IntersectionObserverCallback) { callback = cb; }
    observe = observe; unobserve = unobserve;
  });
  const animate = vi.fn(() => ({ finished: Promise.resolve(), cancel: vi.fn() }));
  vi.stubGlobal('Element', Element);
  Object.defineProperty(Element.prototype, 'animate', { configurable: true, value: animate });
  const root = document.createElement('div');
  root.innerHTML = '<div class="chapter-heading"></div><div class="photo-feature"><div class="photo-layout"></div></div><div class="travel-prose"></div>';
  const motion = { matches: false, addEventListener: vi.fn() };
  installEntrances(root, motion as unknown as MediaQueryList);
  expect(observe).toHaveBeenCalledTimes(2);
  const deliver = (target: Element) => callback([{ target, isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
  const heading = root.children[0];
  deliver(heading); deliver(heading);
  expect(animate).toHaveBeenCalledTimes(1);
  motion.matches = true;
  deliver(root.children[1].children[0]);
  expect(animate).toHaveBeenCalledTimes(1);
  expect(unobserve).toHaveBeenCalledTimes(2);
  Reflect.deleteProperty(Element.prototype, 'animate');
});
