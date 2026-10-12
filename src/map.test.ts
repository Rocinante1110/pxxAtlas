// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { StoryMap } from './map';
import type { Chapter, Coordinate } from './journey';

it('provides named keyboard-focusable links, including the southern chapter photo anchors', () => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.getBoundingClientRect = () => new DOMRect(0, 0, 1200, 800);
  const stages: Chapter[] = [
    { id: 'duku', title: '独库公路', center: [83.72,42.9], date: '', subtitle: '', photos: [], locationPrecision: 'chapter' },
    { id: 'kuqa-area', title: '库车', center: [82.97,41.72], date: '', subtitle: '', photos: [], locationPrecision: 'chapter' },
  ];
  const map = new StoryMap(svg, document.createElement('p'), stages, false, { 'kuqa-area': 'photo-south-kuqa-lamb' });
  map.resize();
  const links = [...svg.querySelectorAll('a')];
  expect(links.map(link => link.getAttribute('href'))).toEqual(['#duku', '#photo-south-kuqa-lamb']);
  expect(links.map(link => link.getAttribute('aria-label'))).toEqual(['跳转到独库公路', '跳转到库车']);
  expect(links.every(link => link.getAttribute('tabindex') === '0' && link.querySelector('.map-stop-hit'))).toBe(true);
});

it.each([[360, 300], [900, 550]])('fits every overview stop at %i × %i without the reading camera', (width, height) => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.getBoundingClientRect = () => new DOMRect(0, 0, width, height);
  const coordinates: Coordinate[] = [[81.33,43.95],[81.14,44.68],[80.83,42.47],[82.20,43.02],[82.43,43.23],[82.98,43.07],[83.72,42.9],[82.97,41.72],[86.85,41.97]];
  const stages: Chapter[] = coordinates.map((center, i) => ({ id: String(i), title: `Stop ${i}`, center, date: '', subtitle: '', photos: [], locationPrecision: 'chapter' }));
  const map = new StoryMap(svg, document.createElement('p'), stages, true);
  map.resize(); map.update(.5, 4, false);
  expect(svg.firstElementChild?.getAttribute('transform')).toBeNull();
  expect(svg.querySelector('.route-active')?.getAttribute('d')).toBe(svg.querySelector('.route-base')?.getAttribute('d'));
  const nodes = [...svg.querySelectorAll('.route-node')];
  expect(nodes).toHaveLength(9);
  for (const node of nodes) {
    expect(Number(node.getAttribute('cx'))).toBeGreaterThan(20);
    expect(Number(node.getAttribute('cx'))).toBeLessThan(width - 20);
    expect(Number(node.getAttribute('cy'))).toBeGreaterThan(20);
    expect(Number(node.getAttribute('cy'))).toBeLessThan(height - 20);
  }
  expect([...svg.querySelectorAll('.node-label')].map(label => label.textContent)).toEqual(['01','02','03','04','05','06','07','08','09']);
});
