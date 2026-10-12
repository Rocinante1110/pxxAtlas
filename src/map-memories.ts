import type { Chapter, Coordinate, JourneyPhoto } from './journey';

export type MapMemory = { kind: 'rainbow' | 'horse' | 'repair'; label: string; coordinate: Coordinate; basis: string };

/** Curated story moments, never inferred from captions or treated as precise tracks. */
export function photoMemory(chapter: Chapter, photo?: JourneyPhoto): MapMemory | null {
  if (photo?.id === 'xiata-double-rainbow') return {
    kind: 'rainbow', label: '遇见双彩虹', coordinate: photo.gps ?? chapter.center,
    basis: '夏塔之后 · 沿途范围示意',
  };
  if (chapter.id === 'kurdening' && ['P032', 'P036', 'P119'].includes(photo?.id ?? '')) return {
    kind: 'horse', label: '林间骑马', coordinate: chapter.center, basis: '库尔德宁 · 景区故事',
  };
  if (photo?.id === 'kurdening-roadside-help') return {
    kind: 'repair', label: '路上的小插曲', coordinate: chapter.center, basis: '库尔德宁 · 景区故事',
  };
  return null;
}

const NS = 'http://www.w3.org/2000/svg';
export class MapMemories {
  readonly node = document.createElementNS(NS, 'g');
  private current: MapMemory['kind'] | null = null;
  private played = new Set<MapMemory['kind']>();
  private animations: Animation[] = [];

  constructor() {
    this.node.setAttribute('class', 'map-memory');
    this.node.setAttribute('role', 'img');
    this.node.style.opacity = '0';
  }

  update(memory: MapMemory | null, point: Coordinate | null, visible: boolean, reduced: boolean) {
    const kind = visible && point ? memory?.kind ?? null : null;
    if (reduced) this.cancel();
    if (!kind || !memory || !point) {
      this.node.style.opacity = '0'; this.node.setAttribute('aria-hidden', 'true');
      this.cancel(); this.current = null; return;
    }
    this.node.setAttribute('transform', `translate(${point[0]} ${point[1] - 58})`);
    this.node.setAttribute('aria-label', `${memory.label}，${memory.basis}`);
    this.node.removeAttribute('aria-hidden');
    this.node.style.opacity = '1';
    if (this.current === kind) return;
    this.cancel(); this.current = kind;
    const graphics = kind === 'rainbow'
      ? `<g class="rainbow-outer"><path d="M-25 0 A25 25 0 0 1 25 0" stroke="#ac827d"/><path d="M-21 0 A21 21 0 0 1 21 0" stroke="#b4a078"/></g><g class="rainbow-inner"><path d="M-16 0 A16 16 0 0 1 16 0" stroke="#b88169"/><path d="M-12 0 A12 12 0 0 1 12 0" stroke="#c5ac73"/><path d="M-8 0 A8 8 0 0 1 8 0" stroke="#77988a"/></g>`
      : kind === 'horse'
        ? '<g class="memory-horse"><path d="M-18 0 Q-23 -7 -25 0 M-17 -3 Q-8 -7 2 -3 L8 -13 L7 -21 L12 -18 L16 -18 L21 -11 L17 -7 L12 -9 L9 1 L4 4 L-14 4 Z" fill="#65796a"/><path d="M-13 4 L-16 15 M-7 4 L-5 15 M4 4 L8 15 M8 1 L13 11 M-8 -5 L-4 -13 L2 -9 L7 -9 M-4 -12 L0 -3 L-2 5"/><circle cx="-3" cy="-19" r="3" fill="#65796a"/></g>'
        : '<g class="memory-repair-car"><path d="M-20 1 L-16 -9 L0 -9 L5 1 L5 10 L-20 10 Z M-14 -6 L-2 -6 L1 0 L-17 0"/><circle cx="-15" cy="11" r="2"/><circle cx="0" cy="11" r="2"/></g><g class="memory-wrench"><path d="M13 -17 A6 6 0 0 0 9 -7 L3 6 A3 3 0 0 0 8 9 L14 -5 A6 6 0 0 0 20 -13 L16 -9 L12 -11 Z" fill="#ae946b"/></g>';
    this.node.innerHTML = `<rect class="memory-paper" x="-80" y="-39" width="160" height="91" rx="12"/><g class="memory-drawing">${graphics}</g><text class="memory-label" y="32" text-anchor="middle"></text><text class="memory-basis" y="46" text-anchor="middle"></text>`;
    const labels = this.node.querySelectorAll('text');
    labels[0].textContent = memory.label; labels[1].textContent = memory.basis;
    if (reduced || !('animate' in this.node)) return;
    const once = !this.played.has(kind); this.played.add(kind);
    const play = (selector: string, frames: Keyframe[], options: KeyframeAnimationOptions) => {
      const target = this.node.querySelector(selector);
      if (target) this.animations.push(target.animate(frames, options));
    };
    if (kind === 'rainbow' && once) {
      play('.rainbow-inner', [{ opacity: 0 }, { opacity: 1 }], { duration: 1000, easing: 'ease-out' });
      play('.rainbow-outer', [{ opacity: 0 }, { opacity: .45 }], { duration: 1100, delay: 450, fill: 'backwards', easing: 'ease-out' });
    }
    if (kind === 'horse') play('.memory-horse', [{ transform: 'translateY(0)' }, { transform: 'translateY(-2px)' }, { transform: 'translateY(0)' }], { duration: 1700, iterations: Infinity, easing: 'ease-in-out' });
    if (kind === 'repair' && once) play('.memory-wrench', [{ transform: 'rotate(0deg)' }, { transform: 'rotate(-12deg)' }, { transform: 'rotate(6deg)' }, { transform: 'rotate(0deg)' }], { duration: 1100, easing: 'ease-in-out' });
  }

  private cancel() { this.animations.forEach(animation => animation.cancel()); this.animations = []; }
}
