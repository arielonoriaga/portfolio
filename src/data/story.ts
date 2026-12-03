import { clamp01 } from './beats';

const SCENE_SWITCH_POINT = 0.5;
const SCENE_SETTLED_LEAD = 0.05;

export function activeScene(p: readonly number[]): number {
  return p.filter((v) => v >= SCENE_SWITCH_POINT).length;
}

export function sceneScrollProgress(index: number, count: number): number {
  const steps = count - 1;
  if (steps <= 0) return 0;
  return clamp01((index - SCENE_SETTLED_LEAD) / steps);
}

export function sceneLabel(index: number, count: number): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(index + 1)} / ${pad(count)}`;
}

export function storyVars(index: number, count: number): string {
  const enter = index === 0 ? '1' : `var(--b${index - 1}, 1)`;
  const exit = index === count - 1 ? '0' : `var(--b${index}, 0)`;
  return `--in: ${enter}; --out: ${exit}`;
}

export function storyRootVars(count: number, steps = count - 1): string {
  const sum = Array.from({ length: steps }, (_, i) => `var(--b${i}, 0)`).join(' + ');
  return `--story-n: ${steps + 1}; --story-progress: calc((${sum || '0'}) / ${Math.max(1, steps)})`;
}

export interface KineticChar {
  readonly char: string;
  readonly index: number;
}

export function kineticWords(text: string): KineticChar[][] {
  let index = 0;
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => [...word].map((char) => ({ char, index: index++ })));
}
