import { installWorld } from './world';
import { assetUrl } from './asset-url';
import { requiredElement } from './dom';
import 'lxgw-wenkai-webfont/lxgwwenkai-bold.css';
import './style.css';
import { installLightbox } from './lightbox';
import { installEntrances } from './entrance';
import { photoMemory } from './map-memories';
import { installRouteOverview } from './route-overview';
import { StoryMap } from './map';
import { followProgress } from './motion';
import { driveProgress, readingPosition, sequenceOverlap, stageProgress, canonicalChapterId, mapReadingStages, photoMapStage, mapStageBounds } from './journey';
import type { Chapter, Journey, JourneyPhoto, ReadingBounds } from './journey';

const root = document.querySelector<HTMLDivElement>('#app');
if (!root) throw new Error('Missing app root');
// The document is populated asynchronously; native restoration would run while it is empty.
history.scrollRestoration = 'manual';
const readingStorageKey = `journey-reading:${location.pathname}${location.search}`;
function savedReadingY(): number | null {
  const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  if (navigation?.type !== 'reload' && navigation?.type !== 'back_forward') return null;
  try {
    const saved = JSON.parse(sessionStorage.getItem(readingStorageKey) ?? 'null') as { y?: number; hash?: string } | null;
    return saved?.hash === location.hash && typeof saved.y === 'number' && Number.isFinite(saved.y) ? Math.max(0, saved.y) : null;
  } catch { return null; }
}
const escape = (text: string) => text.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c] ?? c));
function photo(p: Pick<JourneyPhoto, 'src' | 'width' | 'height' | 'alt'>, eager = false, zoom = true) {
  const preload = eager ? document.querySelector<HTMLLinkElement>('#cover-preload') : null;
  const responsive = preload && preload.getAttribute('href') === assetUrl(p.src)
    ? ` srcset="${escape(preload.imageSrcset)}" sizes="${escape(preload.imageSizes)}" fetchpriority="high"` : '';
  return `<figure class="photo ${p.height > p.width ? 'portrait' : 'landscape'}">${zoom ? `<button class="photo-zoom" type="button" aria-label="${escape(p.alt)} - 查看大图">` : ''}<img${responsive} src="${escape(assetUrl(p.src))}" alt="${escape(p.alt)}" width="${p.width}" height="${p.height}" loading="${eager ? 'eager' : 'lazy'}" decoding="async">${zoom ? '<span class="zoom-hint" aria-hidden="true">放大 +</span></button>' : ''}<span class="media-fallback" hidden>这张照片暂时无法加载</span></figure>`;
}

const leadPhotos = new Set(['P061', 'xiata-distant-mountains', 'kalajun-rolling-grassland', 'P032', 'duku-bare-mountains', 'bosten-final-group']);

function prose(paragraphs?: string[]) {
  return paragraphs?.length ? `<div class="travel-prose">${paragraphs.map(text => `<p>${escape(text)}</p>`).join('')}</div>` : '';
}

async function start() {
  const response = await fetch(assetUrl('/data/journey.json'));
  if (!response.ok) throw new Error('Journey unavailable');
  const data = await response.json() as Journey;
  if (!data.chapters?.length || data.chapters.some(c => !Array.isArray(c.photos) || (!c.photos.length && !c.poster))) throw new Error('Empty journey');
  const cover = data.chapters.find(c => c.title.includes('喀拉峻'))?.photos.find(p => p.role === 'opening') ?? data.chapters.flatMap(c => c.photos)[0] ?? data.chapters.find(c => c.poster)?.poster;
  const coverAsset = data.cover ?? (data.coverPoster ? { src: data.coverPoster, width: data.coverPosterWidth ?? 1672, height: data.coverPosterHeight ?? 941, alt: data.coverPosterAlt ?? '新疆旅行海报', kind: 'poster' as const } : null);
  const coverImage = coverAsset ?? cover;
  if (!coverImage) throw new Error('Missing cover');
  const coverMarkup = photo(coverImage, true, false);
  const openingParagraphs = (data.opening?.paragraphs ?? ['把沿途的风景，与同行的时光，留在这里。']).map(p => `<p>${escape(p)}</p>`).join('');
  const openingMarkup = data.prologue ? `
    <section id="opening" class="prologue" aria-labelledby="opening-title">
      <div class="prologue-preparation"><div class="prologue-copy"><p class="eyebrow">序章 · 出发之前</p><h2 id="opening-title">${escape(data.opening?.heading ?? '从准备出发开始')}</h2>${openingParagraphs}${data.prologue.preparation.caption ? `<p class="prologue-caption">${escape(data.prologue.preparation.caption)}</p>` : ''}</div><div class="prologue-preparation-image">${photo(data.prologue.preparation)}</div></div>
    </section>` : `<section id="opening" class="opening-note" aria-labelledby="opening-title"><p class="eyebrow">出发之前</p><h2 id="opening-title">${escape(data.opening?.heading ?? '一路向远方')}</h2>${openingParagraphs}<a href="#journey" aria-label="继续浏览旅程">↓</a></section>`;
  const offset = data.arrival ? 1 : 0;
  const navigationStages: Chapter[] = data.arrival ? [{ id: data.arrival.id, title: data.arrival.title, center: data.arrival.center, date: '6 月 13 日', subtitle: '', locationPrecision: 'chapter', photos: [] }, ...data.chapters] : data.chapters;
  const mapStages = mapReadingStages(navigationStages);
  const arrivalMarkup = data.arrival ? `<section class="arrival-stage reading-stage" id="${escape(data.arrival.id)}" aria-labelledby="arrival-title">
    <article class="photo-section arrival-stop" data-chapter-index="0"><p class="eyebrow">6 月 13 日 · 抵达</p><h2 id="arrival-title">伊宁机场</h2><p>落地，旅程从这里开始。</p><span class="arrival-rule" aria-hidden="true"></span><p class="arrival-destination">下一站 · 赛里木湖</p></article>
    <article class="photo-section arrival-road" data-chapter-index="0"><div class="photo-layout">${photo(data.arrival.road)}</div><div class="photo-caption"><p>${escape(data.arrival.road.caption)}</p></div></article>
  </section>` : '';
  if (!root) return;
  root.innerHTML = `
    <main><section class="cover ${coverAsset ? 'has-cover' : ''} ${coverAsset?.kind === 'photo' ? 'has-photo-cover' : ''}" id="top" aria-labelledby="cover-title"><div class="cover-title"><p class="eyebrow">${escape(data.coverEyebrow ?? '新疆 · 自驾旅行')}</p><h1 id="cover-title">${data.title === '拼西西新疆之旅' ? '拼西西<br>新疆之旅' : escape(data.title)}</h1><p class="cover-date">${escape(data.dates)}</p></div><div class="cover-image">${coverMarkup}</div><div class="cover-bottom"><span>一路所见</span><a href="#opening">开始浏览 ↓</a></div></section>
    ${openingMarkup}
    <section class="vista-interlude" id="vista" aria-labelledby="vista-title"><div class="vista-message"><span class="ground-message" aria-hidden="true"></span><p class="eyebrow">留给后来者的讯息</p><h2 id="vista-title">前有绝景</h2><a href="#journey">向前走 <span aria-hidden="true">↓</span></a></div></section>
    <section class="journey" id="journey" aria-label="旅行照片与联动地图"><div class="story-column">${arrivalMarkup}${data.chapters.map((c, ci) => `
      <section class="chapter reading-stage" id="${escape(c.id)}" aria-labelledby="title-${escape(c.id)}" data-chapter="${ci}">
        ${c.kind !== 'scenic' ? `<article class="photo-section chapter-opening ${c.poster ? 'has-chapter-poster' : ''}" data-chapter-index="${ci + offset}" data-map-index="${photoMapStage(navigationStages, ci + offset)}">
          <div class="chapter-heading"><div class="chapter-kicker">${escape(c.date)}</div><h2 id="title-${escape(c.id)}">${escape(c.title)}</h2><p>${escape(c.subtitle)}</p></div>
          ${c.poster ? `<figure class="photo chapter-poster"><img src="${escape(assetUrl(c.poster.src))}" alt="${escape(c.poster.alt)}" width="${c.poster.width}" height="${c.poster.height}" loading="lazy" decoding="async"><span class="media-fallback" hidden>海报暂时无法加载</span></figure>` : ''}
        </article>` : ''}
        ${c.photos.map((p, pi) => `${p.id === 'sayram-guozigou' ? `<div class="arrival-triptych">${prose(p.beforeText)}<div class="photo-caption group-intro"><p>${escape(c.photos[2].caption)}</p></div>` : ''}<article class="photo-section story-photo ${leadPhotos.has(p.id) ? 'lead-photo' : ''} ${(p.sequence === 'middle' || p.sequence === 'last') ? 'scene-continuation' : ''} ${p.sequence ? `sequence-${p.sequence}` : ''} ${p.presentation ? `photo-${p.presentation}` : ''} ${c.kind === 'scenic' ? 'scenic-stop' : ''}" data-chapter-index="${ci + offset}" data-photo-index="${pi}" data-map-index="${photoMapStage(navigationStages, ci + offset, pi)}" id="photo-${escape(p.id)}"${p.height > p.width ? ` style="--portrait-ratio:${p.width / p.height}"` : ''}>
          ${c.kind === 'scenic' && pi === 0 ? `<div class="chapter-heading"><div class="chapter-kicker">${escape(c.date)} · 沿途</div><h2 id="title-${escape(c.id)}">${escape(c.title)}</h2><p>${escape(c.subtitle)}</p></div>` : ''}
          ${c.id === 'epilogue' && pi === 0 ? '<h2 class="arrival-label">库车</h2>' : ''}
          ${p.id === 'sayram-guozigou' ? '' : prose(p.beforeText)}
          ${p.id !== 'sayram-guozigou' && p.sequence === 'first' && c.photos.slice(pi + 1).find(q => q.sequence === 'last')?.caption ? `<div class="photo-caption group-intro"><p>${escape(c.photos.slice(pi + 1).find(q => q.sequence === 'last')?.caption ?? '')}</p></div>` : ''}
          <div class="photo-layout">${photo(p, leadPhotos.has(p.id) || c.id === 'duku' || p.id === 'south-kuqa-lamb')}</div>
          ${p.caption && !p.sequence ? `<div class="photo-caption"><p>${escape(p.caption)}</p></div>` : ''}
          ${prose(p.afterText)}
        </article>${p.id === 'P066' ? '</div>' : ''}`).join('')}
      </section>`).join('')}</div>
      <aside class="map-side" aria-label="随阅读联动的行程地图"><div class="map-heading"><div><p class="eyebrow">沿途地点</p><h2 class="map-title"></h2></div><span class="north">↑<small>北</small></span></div><div class="map-canvas"><svg class="story-map" role="img" aria-label="旅行地点连线示意，非实际行车轨迹"></svg><p class="map-fallback" role="status" hidden></p></div><p class="map-disclaimer">地点与连线为行程示意</p><nav class="chapter-nav" aria-label="跳转章节">${navigationStages.map(c => `<a href="#${escape(c.id)}" title="${escape(c.title)}">${escape(c.title)}</a>`).join('')}</nav><div class="map-footer"><span><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a> · <a href="https://www.naturalearthdata.com/about/terms-of-use/" target="_blank" rel="noreferrer">Natural Earth</a></span><a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noreferrer">地形 Mapzen · USGS · NOAA</a></div><div class="reading-track"><span></span></div></aside>
    <button type="button" class="mobile-route" aria-haspopup="dialog" aria-label="打开完整路线并跳转章节">路线 ↗</button></section><footer class="ending"><p class="eyebrow">${escape(data.dates)}</p><h2>${escape(data.ending?.title ?? data.title)}</h2>${data.ending?.caption ? `<p>${escape(data.ending.caption)}</p>` : ''}<a href="#top">回到封面 ↑</a><small>© 2026 Sky</small></footer></main>`;

  installLightbox(root);
  const routeButton = document.createElement('button');
  routeButton.type = 'button'; routeButton.className = 'route-overview-trigger';
  routeButton.textContent = '回看完整路线 ↗';
  routeButton.setAttribute('aria-haspopup', 'dialog');
  requiredElement(root, '.ending>a').before(routeButton);
  requiredElement(root, '.mobile-route').addEventListener('click', () => routeButton.click());
  installRouteOverview(routeButton, mapStages, navigationStages, data.dates);
  const get = <T extends Element>(selector: string): T => {
    const node = document.querySelector<T>(selector);
    if (!node) throw new Error(`Missing ${selector}`);
    return node;
  };
  const sections = [...document.querySelectorAll<HTMLElement>('.photo-section')];
  const links = [...document.querySelectorAll<HTMLAnchorElement>('.chapter-nav a')];
  const destinations = Object.fromEntries(navigationStages.flatMap(chapter => chapter.mapStops?.map(stop => [stop.id, `photo-${stop.fromPhotoId}`]) ?? [[chapter.id, chapter.id]]));
  const mapSvg = get<SVGSVGElement>('.story-map');
  mapSvg.setAttribute('role', 'group');
  mapSvg.setAttribute('aria-label', '旅行地点连线示意，点击地点跳转章节，非实际行车轨迹');
  const map = new StoryMap(mapSvg, get<HTMLElement>('.map-fallback'), mapStages, false, destinations);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const world = installWorld(get<HTMLElement>('.map-canvas'), sections, mapStages, motion);
  const triptych = sections.filter(node => node.closest('.arrival-triptych'));
  const firstGrouped = sections.indexOf(triptych[0]);
  let cameraBounds: ReadingBounds[] = [];
  installEntrances(root, motion);
  let sectionBounds: ReadingBounds[] = []; let chapterBounds: ReadingBounds[] = []; let frame = 0; let last = -1;
  let displayedProgress: number | null = null; let previousTime = 0; let lastTitle = '';
  const measure = () => {
    const bounds = (node: HTMLElement) => ({ top: node.getBoundingClientRect().top + scrollY, height: node.offsetHeight });
    sectionBounds = sections.map(bounds); chapterBounds = mapStageBounds(sectionBounds, sections.map(section => Number(section.dataset.mapIndex ?? section.dataset.chapterIndex)));
    cameraBounds = sequenceOverlap(sectionBounds, firstGrouped, triptych.length);
  };
  const render = (time = performance.now()) => {
    frame = 0;
    const readingY = scrollY + innerHeight * .4;
    const current = readingPosition(sectionBounds, readingY);
    const node = sections[current.index];
    const ci = Number(node.dataset.chapterIndex);
    const mi = Number(node.dataset.mapIndex ?? ci);
    const c = mapStages[mi];
    const chapter = readingPosition(chapterBounds, readingY);
    const progress = stageProgress(chapter.index, chapter.local, mapStages.length, !!data.arrival);
    const mapTitle = data.arrival && ci === 0 && node.classList.contains('arrival-road') ? '前往赛里木湖' : c.title;
    if (lastTitle !== mapTitle) {
      lastTitle = mapTitle;
      const title = get<HTMLElement>('.map-title');
      title.textContent = mapTitle;
      if (!motion.matches) { title.getAnimations().forEach(animation => animation.cancel()); title.animate([{ opacity: .25 }, { opacity: 1 }], { duration: 300 }); }
    }
    if (last !== ci) {
      last = ci;
      links.forEach((link, index) => { link.classList.toggle('active', index === ci); if (index === ci) link.setAttribute('aria-current', 'step'); else link.removeAttribute('aria-current'); });
    }
    displayedProgress = displayedProgress === null || motion.matches ? progress : followProgress(displayedProgress, progress, previousTime ? time - previousTime : 16);
    previousTime = time;
    const end = sectionBounds[sectionBounds.length - 1];
    const shot = innerWidth <= 850
      ? readingPosition(cameraBounds, scrollY + innerHeight * .55)
      : cameraBounds === sectionBounds ? current : readingPosition(cameraBounds, readingY);
    world(shot.index, shot.local, driveProgress(chapterBounds, readingY),
      scrollY + innerHeight > sectionBounds[0].top && scrollY < end.top + end.height);
    map.update(displayedProgress, mi, motion.matches);
    const arriving = !!data.arrival && ci === 0;
    const stageRect = node.getBoundingClientRect();
    const visible = stageRect.top < innerHeight * .8 && stageRect.bottom > 0;
    const photoIndex = node.dataset.photoIndex;
    const currentPhoto = photoIndex === undefined ? undefined : navigationStages[ci].photos[Number(photoIndex)];
    map.memory(photoMemory(navigationStages[ci], currentPhoto), visible, motion.matches);
    map.transport(arriving ? (node.classList.contains('arrival-road') ? 'car' : 'plane') : c.id === 'duku' && visible ? 'car' : null, visible, motion.matches);
    map.connect(arriving ? null : node.querySelector<HTMLImageElement>('.photo-layout img'), mi);
    if (displayedProgress !== progress) frame = requestAnimationFrame(render);
    else previousTime = 0;
    get<HTMLElement>('.reading-track span').style.transform = `scaleX(${(current.index + current.local) / sections.length})`;
  };
  const schedule = () => { if (!frame) frame = requestAnimationFrame(render); };
  const restoreAnchor = () => {
    if (!location.hash) { scrollTo({ top: 0, behavior: 'instant' }); return; }
    try { document.getElementById(canonicalChapterId(decodeURIComponent(location.hash.slice(1))))?.scrollIntoView({ behavior: 'instant' }); }
    catch { /* An invalid URL fragment should not prevent reading the journey. */ }
  };
  measure(); map.resize(); render(); void map.load();
  const legacyAnchor = ['kuqa', 'bosten'].includes(location.hash.slice(1));
  const restoreY = legacyAnchor ? null : savedReadingY();
  requestAnimationFrame(() => {
    if (restoreY !== null) {
      scrollTo({ top: restoreY, behavior: 'instant' });
    } else if (location.hash) {
      restoreAnchor();
    }
    // Loading a saved position is restoration, not a journey from the cover.
    displayedProgress = null; previousTime = 0;
    measure(); schedule();
  });
  addEventListener('pagehide', () => {
    try { sessionStorage.setItem(readingStorageKey, JSON.stringify({ y: scrollY, hash: location.hash })); }
    catch { /* Storage can be disabled; chapter links still restore without it. */ }
  });
  // Manual scroll restoration also applies to Back/Forward between same-page chapters.
  // popstate handles those traversals without intercepting ordinary smooth anchor clicks.
  addEventListener('popstate', () => {
    restoreAnchor(); measure(); schedule();
  });
  addEventListener('hashchange', () => {
    if (['kuqa', 'bosten'].includes(location.hash.slice(1))) { restoreAnchor(); measure(); schedule(); }
  });
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', () => { measure(); map.resize(); schedule(); });
  addEventListener('pageshow', () => { measure(); schedule(); });
  motion.addEventListener('change', schedule);
  const observer = new ResizeObserver(() => { measure(); schedule(); });
  observer.observe(get<HTMLElement>('main'));
  for (const img of document.querySelectorAll<HTMLImageElement>('.photo img')) {
    const fail = () => { img.hidden = true; const fallback = img.closest('.photo')?.querySelector<HTMLElement>('.media-fallback'); const trigger = img.closest<HTMLButtonElement>('.photo-zoom'); if (trigger) trigger.disabled = true; if (fallback) fallback.hidden = false; };
    img.addEventListener('error', fail);
    if (img.complete && !img.naturalWidth) fail();
  }
}
root.innerHTML = '<p class="loading-message" role="status">正在打开旅行影像…</p>';
void start().catch(() => { root.innerHTML = '<div class="loading-message"><h1>旅行影像暂时无法打开</h1><p>请检查本地服务后刷新页面。</p><button onclick="location.reload()">重新加载</button></div>'; });
