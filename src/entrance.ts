/** Animate only selected visual accents; content remains visible without JS support. */
export function installEntrances(root: HTMLElement, motion: MediaQueryList) {
  if (!('IntersectionObserver' in window) || !('animate' in Element.prototype)) return;
  const playing = new Set<Animation>();
  const seen = new WeakSet<Element>();
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting || seen.has(entry.target)) continue;
      seen.add(entry.target); observer.unobserve(entry.target);
      if (motion.matches) continue;
      const animation = entry.target.animate([{ opacity: .35 }, { opacity: 1 }], { duration: 550, easing: 'ease-out' });
      playing.add(animation);
      animation.finished.then(() => playing.delete(animation), () => playing.delete(animation));
    }
  }, { threshold: .12 });
  root.querySelectorAll('.chapter-heading, .photo-feature .photo-layout, .photo-finale .photo-layout').forEach(node => observer.observe(node));
  motion.addEventListener('change', () => { if (motion.matches) { playing.forEach(animation => animation.cancel()); playing.clear(); } });
}
