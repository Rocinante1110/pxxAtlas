import { requiredElement } from './dom';
// @vitest-environment happy-dom
import { beforeEach, expect, it, vi } from 'vitest';
import { installRouteOverview } from './route-overview';
import type { Chapter } from './journey';
const spies = vi.hoisted(() => ({ resize: vi.fn(), load: vi.fn() }));
vi.mock('./map', () => ({ StoryMap: class { resize = spies.resize; load = spies.load; } }));
const chapters: Chapter[] = [{ id: 'sayram', title: '赛里木湖', date: '', subtitle: '', center: [81.14, 44.68], locationPrecision: 'chapter', photos: [] }];
beforeEach(() => {
  vi.clearAllMocks();
  document.body.innerHTML = '<section class="reading-stage" id="sayram"><h2>赛里木湖</h2></section><button id="open">回看完整路线</button>';
});
it('loads an independent overview once and returns focus on close', async () => {
  const opener = requiredElement<HTMLButtonElement>(document, '#open');
  installRouteOverview(opener, chapters, chapters, '2026');
  opener.click();
  const dialog = requiredElement<HTMLDialogElement>(document, 'dialog');
  expect(dialog.open).toBe(true); expect(spies.load).toHaveBeenCalledTimes(1);
  dialog.close();
  await vi.waitFor(() => expect(document.activeElement).toBe(opener));
  expect(document.body.style.overflow).toBe('');
  opener.click(); expect(spies.load).toHaveBeenCalledTimes(1);
});
it('jumps to a selected chapter instead of restoring the old reading position', async () => {
  const target = requiredElement<HTMLElement>(document, '#sayram');
  const scroll = vi.spyOn(target, 'scrollIntoView').mockImplementation(() => {});
  const opener = requiredElement<HTMLButtonElement>(document, '#open');
  installRouteOverview(opener, chapters, chapters, '2026');
  opener.click(); requiredElement<HTMLButtonElement>(document, 'dialog li button').click();
  await vi.waitFor(() => expect(scroll).toHaveBeenCalled());
  expect(location.hash).toBe('#sayram');
  expect(document.activeElement).toBe(target.querySelector('h2'));
  expect(requiredElement<HTMLDialogElement>(document, 'dialog').open).toBe(false);
});

it('limits zoom and resets the overview independently of the journey', () => {
  const opener = requiredElement<HTMLButtonElement>(document, '#open');
  installRouteOverview(opener, chapters, chapters, '2026');
  opener.click();
  const svg = requiredElement<SVGSVGElement>(document, '.overview-map svg');
  const buttons = document.querySelectorAll<HTMLButtonElement>('.overview-tools button');
  for (let i = 0; i < 10; i++) buttons[0].click();
  expect(svg.style.transform).toContain('scale(4)');
  buttons[1].click();
  expect(svg.style.transform).toContain('scale(1)');
  requiredElement<HTMLDialogElement>(document, 'dialog').close();
});
