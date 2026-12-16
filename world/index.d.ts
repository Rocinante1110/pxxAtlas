import type { Chapter } from '../src/journey';
export function createWorld(host: HTMLElement, stages: Chapter[], ids: string[], invalidate: () => void): Promise<(position: number, progress: number) => void>;
