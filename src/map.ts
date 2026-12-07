import { assetUrl } from './asset-url';
import { geoArea, geoMercator, geoPath } from 'd3-geo';
import type { FeatureCollection, Geometry, Polygon } from 'geojson';
import type { Chapter, Coordinate } from './journey';
import { bounded } from './journey';
import { routePoint, cameraZoom, containedImageBounds, crossingWeight } from './motion';
import { MapMemories } from './map-memories';
import type { MapMemory } from './map-memories';

const NS = 'http://www.w3.org/2000/svg';
function element<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string> = {}) {
  const node = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}
function orient(polygon: Polygon): Polygon {
  const copy = structuredClone(polygon);
  if (geoArea(copy) > 2 * Math.PI) copy.coordinates.forEach(ring => ring.reverse());
  return copy;
}
function normalize(geometry: Geometry): Geometry {
  if (geometry.type === 'Polygon') return orient(geometry);
  if (geometry.type === 'MultiPolygon') return { type: 'MultiPolygon', coordinates: geometry.coordinates.map(coordinates => orient({ type: 'Polygon', coordinates }).coordinates) };
  return geometry;
}

export class StoryMap {
  private data?: FeatureCollection;
  private terrain?: { bounds: [number, number, number, number]; image: string };
  private projection = geoMercator();
  private camera = element('g');
  private active = element('path', { class: 'route-active' });
  private marker = element('g');
  private plane = element('g', { class: 'transport-icon plane-icon' });
  private car = element('g', { class: 'transport-icon car-icon' });
  private arrivalPlayed = false;
  private memories = new MapMemories();
  private connector = element('path', { class: 'photo-connector' });
  private connectedPhoto: HTMLImageElement | null = null;
  private tx = 0; private ty = 0; private scale = 1;
  private route: Coordinate[] = [];
  private labels: SVGTextElement[] = [];
  private width = 1; private height = 1;
  private state: { progress: number; chapter: number; reduced: boolean } = { progress: 0, chapter: 0, reduced: false };
  constructor(private svg: SVGSVGElement, private fallback: HTMLElement, private chapters: Chapter[], private overview = false, private destinations: Record<string, string> = {}) {
    this.plane.append(element('path', { d: 'M0 -10 L2 -2 L9 3 L9 5 L2 2 L2 7 L5 9 L5 10 L0 9 L-5 10 L-5 9 L-2 7 L-2 2 L-9 5 L-9 3 L-2 -2 Z' }));
    this.car.append(element('path', { d: 'M-7 -4 L-5 -9 L5 -9 L7 -4 L8 -2 L8 7 L5 7 L5 5 L-5 5 L-5 7 L-8 7 L-8 -2 Z M-4 -6 L4 -6 L5 -2 L-5 -2 Z', 'fill-rule': 'evenodd' }));
    this.marker.append(this.plane, this.car);
    this.marker.append(element('circle', { r: '12', class: 'marker-halo' }), element('circle', { r: '4', class: 'marker-core' }));
  }

  async load() {
    try {
      const responses = await Promise.all(['/data/journey-map.geojson', '/data/regional-water.geojson', '/data/terrain.json', '/data/tekes-water.geojson'].map(url => fetch(assetUrl(url))));
      if (responses.some(response => !response.ok)) throw new Error('Map unavailable');
      const [shoreline, regional, terrain, tekes] = await Promise.all(responses.map(response => response.json()));
      const data = { type: 'FeatureCollection', features: [...shoreline.features, ...regional.features, ...tekes.features] } as FeatureCollection;
      // The OSM relation's largest closed member is the actual lake outline.
      const lakeRing = shoreline.features.filter((f: { geometry: Geometry }) => f.geometry.type === 'LineString')
        .sort((a: { geometry: { coordinates: Coordinate[] } }, b: { geometry: { coordinates: Coordinate[] } }) => b.geometry.coordinates.length - a.geometry.coordinates.length)[0];
      if (lakeRing) {
        const ring = lakeRing.geometry.coordinates as Coordinate[];
        if (ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]) data.features.unshift({ type: 'Feature', properties: { kind: 'water', name: '赛里木湖' }, geometry: { type: 'Polygon', coordinates: [ring] } });
      }
      this.terrain = terrain;
      if (data.type !== 'FeatureCollection') throw new Error('Invalid map');
      this.data = { ...data, features: data.features.filter(f => f.geometry).map(f => ({ ...f, geometry: normalize(f.geometry) })) };
      this.fallback.hidden = true; this.resize();
    } catch {
      this.fallback.textContent = '地理底图未加载 · 仍可查看地点连线'; this.fallback.hidden = false;
    }
  }

  resize() {
    const rect = this.svg.getBoundingClientRect();
    this.width = Math.max(1, rect.width); this.height = Math.max(1, rect.height);
    const w = this.width; const h = this.height;
    this.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const coordinates = this.chapters.map(c => c.center);
    this.projection.fitExtent(this.overview ? [[w * .14, h * .18], [w * .79, h * .82]] : [[w * .27, h * .17], [w * .73, h * .83]], { type: 'MultiPoint', coordinates });
    const path = geoPath(this.projection);
    this.camera.replaceChildren(); this.svg.replaceChildren(this.camera, this.connector, this.memories.node); this.labels = [];
    if (this.terrain) {
      const [west, south, east, north] = this.terrain.bounds;
      const [left, top] = this.projection([west, north]) ?? [0, 0];
      const [right, bottom] = this.projection([east, south]) ?? [0, 0];
      const relief = element('image', { href: assetUrl(this.terrain.image), x: String(left), y: String(top), width: String(right-left), height: String(bottom-top), preserveAspectRatio: 'none', class: 'map-relief' });
      relief.addEventListener('error', () => { this.fallback.hidden = false; this.fallback.textContent = '地形暂不可用 · 地点与水系仍可浏览'; });
      this.camera.append(relief);
    }
    const grid = element('g', { class: 'coordinate-grid' });
    for (let lon = 76; lon <= 91; lon += .5) grid.append(element('path', { d: path({ type: 'LineString', coordinates: [[lon, 39], [lon, 48]] }) ?? '' }));
    for (let lat = 39; lat <= 48; lat += .5) grid.append(element('path', { d: path({ type: 'LineString', coordinates: [[76, lat], [91, lat]] }) ?? '' }));
    this.camera.append(grid);
    for (const f of this.data?.features ?? []) {
      if (f.geometry.type === 'Point') continue;
      const area = f.geometry.type === 'Polygon' || f.geometry.type === 'MultiPolygon';
      this.camera.append(element('path', { d: path(f) ?? '', class: area ? 'map-water' : f.properties?.kind === 'river' ? 'map-river' : 'map-shoreline' }));
    }
    const regions: [string, Coordinate, string][] = [['天 山', [82.25, 42.10], 'mountain'], ['伊 犁 河 谷', [81.7, 43.65], 'region'], ['准 噶 尔 盆 地', [85.5, 45.25], 'region'], ['塔 里 木 盆 地', [83.5, 40.85], 'region'], ['博斯腾湖', [86.85, 41.97], 'water-label'], ['伊宁', [81.32, 43.92], 'town'], ['库车', [82.97, 41.72], 'town'], ['库尔勒', [86.17, 41.73], 'town']];
    for (const [name, coordinate, kind] of regions) {
      if (this.chapters.some(chapter => chapter.title === name)) continue;
      const [x, y] = this.projection(coordinate) ?? [0, 0];
      const label = element('text', { x: String(x), y: String(y), class: `region-label ${kind}` }); label.textContent = name; this.camera.append(label);
    }
    const projected = coordinates.map(c => this.projection(c) as Coordinate);
    const samples = Math.max(1, this.chapters.length - 1) * 80;
    this.route = Array.from({ length: samples + 1 }, (_, i) => routePoint(projected, i / samples));
    const routePath = this.route.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join('');
    this.active.setAttribute('d', routePath);
    this.camera.append(element('path', { d: routePath, class: 'route-base' }), this.active);
    for (const [i, c] of this.chapters.entries()) {
      const [x, y] = this.projection(c.center) ?? [0, 0];
      const group = !this.overview ? element('a', { href: `#${this.destinations[c.id] ?? c.id}`, class: 'map-stop-link', 'aria-label': `跳转到${c.title}`, tabindex: '0' }) : element('g');
      if (!this.overview) group.append(element('circle', { cx: String(x), cy: String(y), r: '16', class: 'map-stop-hit' }));
      group.append(element('circle', { cx: String(x), cy: String(y), r: '3', class: 'route-node' }));
      const label = element('text', { x: String(x + 8), y: String(y + (i % 2 ? 16 : -9)), class: 'node-label' });
      label.textContent = this.overview ? String(i + 1).padStart(2, '0') : c.title; group.append(label); this.camera.append(group); this.labels.push(label);
    }
    this.marker.append(this.plane, this.car);
    this.camera.append(this.marker);
    this.update(this.state.progress, this.state.chapter, this.state.reduced);
  }

  update(progress: number, chapter: number, reduced: boolean) {
    this.state = { progress, chapter, reduced };
    if (!this.route.length) return;
    if (this.overview) {
      this.camera.removeAttribute('transform');
      this.active.setAttribute('d', this.route.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join(''));
      this.marker.style.display = 'none';
      this.connector.style.display = 'none';
      this.labels.forEach(label => label.classList.remove('current'));
      return;
    }
    const fraction = reduced ? chapter / Math.max(1, this.chapters.length - 1) : bounded(progress);
    const position = fraction * (this.route.length - 1);
    const i = Math.min(Math.floor(position), this.route.length - 2); const t = position - i;
    const a = this.route[i]; const b = this.route[i + 1];
    const x = a[0] + (b[0] - a[0]) * t; const y = a[1] + (b[1] - a[1]) * t;
    // Draw geometry ending at the marker; SVG dash distances vary under non-scaling strokes.
    this.active.setAttribute('d', this.route.slice(0, i + 1).map(([px, py], index) => `${index ? 'L' : 'M'}${px},${py}`).join('') + `L${x},${y}`);
    this.marker.setAttribute('transform', `translate(${x} ${y})`);
    const crossing = this.chapters.findIndex(c => c.id === 'duku');
    const weight = reduced ? 0 : crossingWeight(progress, this.chapters.length, crossing);
    const baseScale = reduced ? 1.75 : cameraZoom(progress, this.chapters.length);
    const scale = baseScale + (1.25 - baseScale) * weight;
    const south = this.chapters[crossing + 1];
    const north = this.chapters[crossing];
    const center = north && south ? this.projection([(north.center[0] + south.center[0]) / 2, (north.center[1] + south.center[1]) / 2]) : null;
    const cameraX = x + ((center?.[0] ?? x) - x) * weight;
    const cameraY = y + ((center?.[1] ?? y) - y) * weight;
    const desktop = this.width > 850 && this.height > 550;
    this.scale = scale; this.tx = this.width * (desktop ? .76 : .5) - cameraX * scale; this.ty = this.height * (this.width <= 850 && !this.overview ? .32 : .46) - cameraY * scale;
    this.camera.setAttribute('transform', `translate(${this.tx} ${this.ty}) scale(${scale})`);
    this.labels.forEach((label, index) => {
      label.classList.toggle('current', index === chapter);
      label.textContent = this.chapters[index].title;
    });
  }

  memory(memory: MapMemory | null, visible: boolean, reduced: boolean) {
    const point = memory ? this.projection(memory.coordinate) : null;
    this.memories.update(memory, point ? [point[0] * this.scale + this.tx, point[1] * this.scale + this.ty] : null, visible && !this.overview, reduced);
  }

  /** Transport follows the existing schematic route, never a claimed road track. */
  transport(kind: 'plane' | 'car' | null, visible: boolean, reduced: boolean) {
    this.plane.style.display = kind === 'plane' ? 'inline' : 'none';
    this.car.style.display = kind === 'car' ? 'inline' : 'none';
    this.marker.classList.toggle('has-transport', kind !== null);
    if (visible && kind === 'plane' && !this.arrivalPlayed) {
      this.arrivalPlayed = true;
      if (!reduced) this.plane.animate([{ opacity: 0, transform: 'translate(8px, -12px) scale(.8)' }, { opacity: 1, transform: 'translate(0, 0) scale(1)' }], { duration: 850, easing: 'ease-out' });
    }
    if (reduced) this.plane.getAnimations().forEach(animation => animation.cancel());
  }

  /** Visual association with the chapter area, never a photo's inferred bearing. */
  connect(photo: HTMLImageElement | null, chapter: number) {
    const map = this.svg.getBoundingClientRect();
    if (!photo || photo.hidden || this.width <= 850 || this.height <= 550) { this.connector.style.opacity = '0'; return; }
    const rect = containedImageBounds(photo.getBoundingClientRect(), photo.naturalWidth, photo.naturalHeight);
    const top = Math.max(rect.top, map.top + 100); const bottom = Math.min(rect.bottom, map.bottom - 145);
    const point = this.projection(this.chapters[chapter].center);
    if (!point || bottom - top < 60) { this.connector.style.opacity = '0'; return; }
    const x = point[0] * this.scale + this.tx; const y = point[1] * this.scale + this.ty;
    if (x < rect.right - map.left + 25 || x > this.width - 30 || y < 80 || y > this.height - 140) { this.connector.style.opacity = '0'; return; }
    const left = rect.right - map.left;
    this.connector.setAttribute('d', `M${left},${top-map.top} L${x},${y} L${left},${bottom-map.top} Z`);
    if (this.connectedPhoto !== photo && !this.state.reduced) {
      this.connector.getAnimations().forEach(animation => animation.cancel());
      this.connector.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280 });
    }
    this.connectedPhoto = photo;
    this.connector.style.opacity = '1';
  }
}
