import { requiredElement } from './dom';
import { StoryMap } from './map';
import type { Chapter } from './journey';

/** The overview has its own camera; opening it never moves the reading map. */
export function installRouteOverview(trigger: HTMLButtonElement, stages: Chapter[], navigation: Chapter[], dates: string) {
  const dialog = document.createElement('dialog');
  dialog.className = 'route-overview';
  dialog.setAttribute('aria-labelledby', 'route-overview-title');
  dialog.innerHTML = '<header><div><p class="eyebrow"></p><h2 id="route-overview-title">回看完整路线</h2></div><button type="button" class="route-close">返回游记 ×</button></header><div class="overview-layout"><div class="overview-map"><svg role="img" aria-label="从伊宁机场到博斯腾湖的全程地点连线示意"></svg><p class="overview-fallback" role="status" hidden></p></div><nav aria-label="回看旅途章节"><p>再回到某一站</p><ol></ol></nav></div><footer><p>地点连线为行程示意，非实际行车轨迹。</p><p><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a> · <a href="https://www.naturalearthdata.com/about/terms-of-use/" target="_blank" rel="noreferrer">Natural Earth</a> · <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noreferrer">地形 Mapzen / USGS / NOAA</a></p></footer>';
  requiredElement(dialog, '.eyebrow').textContent = dates;
  let destination: string | null = null;
  const list = requiredElement(dialog, 'ol');
  const memories: Record<string, string> = {
    sayram: '果子沟大桥', xiata: '双彩虹', kurdening: '马队与修车', duku: '翻越天山', 'bosten-area': '车队合照'
  };
  stages.forEach(stage => {
    const chapter = navigation.find(c => c.id === stage.id || c.mapStops?.some(stop => stop.id === stage.id));
    if (!chapter) return;
    const destinationId = chapter.mapStops?.find(stop => stop.id === stage.id)?.fromPhotoId;
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button'; button.textContent = stage.title;
    button.addEventListener('click', () => {
      destination = destinationId ? `photo-${destinationId}` : chapter.id;
      dialog.close();
    });
    if (memories[stage.id]) button.dataset.memory = memories[stage.id];
    item.append(button); list.append(item);
  });
  document.body.append(dialog);
  const svg = requiredElement<SVGSVGElement>(dialog, 'svg');
  const fallback = requiredElement<HTMLElement>(dialog, '.overview-fallback');
  const map = new StoryMap(svg, fallback, stages, true);
  const tools = document.createElement('div');
  tools.className = 'overview-tools';
  requiredElement(dialog, '.overview-map').append(tools);
  let zoom = 1, x = 0, y = 0;
  let drag: {x:number; y:number} | null = null;
  const apply = (factor: number) => {
    zoom = Math.max(1, Math.min(4, factor));
    const bound = (v: number, size: number) => Math.sign(v) * Math.min(Math.abs(v), size * (zoom - 1) / 2);
    x = bound(x, svg.clientWidth);
    y = bound(y, svg.clientHeight);
    svg.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + zoom + ')';
  };
  ['放大', '复位', '缩小'].forEach((label, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.onclick = () => apply(i === 1 ? 1 : zoom * (i ? .8 : 1.25));
    tools.append(button);
  });
  svg.addEventListener('wheel', event => {
    event.preventDefault();
    apply(zoom * Math.exp(-event.deltaY * .0015));
  }, { passive: false });
  svg.onpointerdown = event => {
    if (zoom <= 1) return;
    drag = {x:event.clientX-x, y:event.clientY-y};
    svg.setPointerCapture(event.pointerId);
  };
  svg.onpointermove = event => {
    if (!drag) return;
    x = event.clientX - drag.x;
    y = event.clientY - drag.y;
    apply(zoom);
  };
  svg.onlostpointercapture = () => { drag = null; };
  let loaded = false;
  let overflow = '';
  let readingY = 0;
  let opener: HTMLElement = trigger;
  trigger.addEventListener('click', () => {
    opener = document.querySelector<HTMLElement>('.mobile-route:focus') ?? trigger;
    if (dialog.open) return;
    destination = null;
    overflow = document.body.style.overflow; readingY = scrollY;
    document.body.style.overflow = 'hidden';
    dialog.showModal(); map.resize(); apply(1);
    if (!loaded) { loaded = true; void map.load(); }
  });
  requiredElement(dialog, '.route-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    document.body.style.overflow = overflow;
    const target = destination ? document.getElementById(destination) : null;
    if (target) {
      history.pushState(null, '', `#${destination}`);
      target.scrollIntoView({ behavior: 'instant' });
      const focusTarget = target.querySelector<HTMLElement>('h2, .photo-zoom') ?? target;
      if (!focusTarget.matches('button, a[href]')) focusTarget.setAttribute('tabindex', '-1');
      focusTarget.focus({ preventScroll: true });
    } else {
      opener.focus({ preventScroll: true });
      scrollTo({ top: readingY, behavior: 'instant' });
    }
  });
  new ResizeObserver(() => { if (dialog.open) map.resize(); }).observe(svg);
}
