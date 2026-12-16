import type { Chapter } from './journey';

type Update = (position: number, progress: number) => void;
interface WorldModule {
  createWorld: (host: HTMLElement, stages: Chapter[], ids: string[], invalidate: () => void) => Promise<Update>;
}

export function installWorld(parent: HTMLElement, sections: HTMLElement[], stages: Chapter[], motion: MediaQueryList) {
  const host = document.createElement('div');
  host.className = 'world';
  host.setAttribute('aria-hidden', 'true');
  parent.prepend(host);
  const ids = sections.map(node => node.id.replace(/^photo-/, '') || (node.classList.contains('arrival-stop') ? 'airport' : ''));
  let update: Update | undefined;
  let started = false;
  let failed = false;
  let visible = false;
  let position = 0;
  let route = 0;
  let frame = 0;
  let shown = NaN, last = 0;
  function fallback() {
    failed = true;
    parent.classList.remove('world-ready');
    host.remove();
  }
  function paint() {
    frame = 0;
    if (!visible || motion.matches || failed || !update) {
      parent.classList.remove('world-ready');
      return;
    }
    try {
      const now = performance.now();
      const gap = position - shown;
      if (!Number.isFinite(shown) || Math.abs(gap) > 2 || Math.abs(gap) < .001) shown = position;
      else shown += gap * (1 - Math.exp(-Math.min(50, now - last) / 150));
      last = now;
      update(shown, route);
      if (shown !== position) schedule();
      parent.classList.add('world-ready');
    } catch (error) {
      console.warn('地图已切换为二维', error);
      fallback();
    }
  }
  const schedule = () => { if (!frame) frame = requestAnimationFrame(paint); };
  const load = async () => {
    if (started || motion.matches || !window.WebGL2RenderingContext || new URLSearchParams(location.search).has('flat')) return;
    started = true;
    try {
      const module: WorldModule = await import('../world/index.js');
      update = await module.createWorld(host, stages, ids, schedule);
      new ResizeObserver(schedule).observe(parent);
      schedule();
    } catch (error) {
      console.warn('三维场景不可用', error);
      fallback();
    }
  };
  host.addEventListener('webglcontextlost', fallback, true);
  new IntersectionObserver(entries => { if (entries[0].isIntersecting) void load(); }, {rootMargin: '100%'}).observe(parent);
  return (index: number, local: number, progress: number, active: boolean) => {
    // The map shares the photo reader's section and stage, including reverse scrolling.
    position = index + local;
    route = progress;
    visible = active;
    if (active) void load();
    if (update) schedule();
  };
}
