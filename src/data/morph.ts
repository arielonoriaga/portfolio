import { clamp01, stickyScrollProgress } from './beats';

export const DUST = -1;

export interface MorphPhase {
  readonly from: number;
  readonly to: number;
  readonly t: number;
}

const SHAPE_LEAD = 0.1;
const SHAPE_SPAN = 0.45;
const FLOW_ENTER_SPAN = 0.7;

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function sampleMask(alpha: ArrayLike<number>, width: number, count: number, rand: () => number): Float32Array {
  const filled: number[] = [];
  for (let i = 0; i < alpha.length; i++) if (alpha[i]! > 127) filled.push(i);
  const out = new Float32Array(count * 2);
  if (!filled.length) return out;
  for (let i = 0; i < count; i++) {
    const pixel = filled[Math.floor(rand() * filled.length)]!;
    out[i * 2] = (pixel % width) + rand();
    out[i * 2 + 1] = Math.floor(pixel / width) + rand();
  }
  return out;
}

export function gridMask(alpha: ArrayLike<number>, width: number, cell: number, count: number, rand: () => number): Float32Array {
  const rows = Math.floor(alpha.length / width);
  const cells: number[] = [];
  for (let y = cell / 2; y < rows; y += cell) {
    for (let x = cell / 2; x < width; x += cell) {
      if (alpha[Math.floor(y) * width + Math.floor(x)]! > 127) cells.push(x, y);
    }
  }
  const out = new Float32Array(count * 2);
  const n = cells.length / 2;
  if (!n) return out;
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  for (let i = 0; i < count; i++) {
    const c = order[i % n]!;
    out[i * 2] = cells[c * 2]!;
    out[i * 2 + 1] = cells[c * 2 + 1]!;
  }
  return out;
}

export function scatter(count: number, width: number, height: number, rand: () => number): Float32Array {
  const out = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    out[i * 2] = rand() * width;
    out[i * 2 + 1] = rand() * height;
  }
  return out;
}

export function stickyTop(top: number, height: number, viewport: number): number {
  return top > 0 ? top : Math.min(0, top + height - viewport);
}

export function storyPhase(top: number, height: number, viewport: number, count: number): MorphPhase {
  const enter = clamp01(1 - top / viewport);
  if (enter < 1) return { from: DUST, to: 0, t: enter };
  const exit = clamp01(-(top + height - viewport) / viewport);
  if (exit > 0) return { from: count - 1, to: DUST, t: exit };
  const steps = count - 1;
  if (steps < 1) return { from: 0, to: 0, t: 1 };
  const x = stickyScrollProgress(top, height, viewport) * steps;
  const i = Math.max(0, Math.min(steps - 1, Math.floor(x)));
  return { from: i, to: i + 1, t: clamp01((x - i - SHAPE_LEAD) / SHAPE_SPAN) };
}

export function flowPhase(top: number, viewport: number): MorphPhase {
  return { from: DUST, to: 0, t: clamp01((viewport - top) / (viewport * FLOW_ENTER_SPAN)) };
}
