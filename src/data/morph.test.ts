import { describe, expect, test } from 'bun:test';
import { DUST, flowPhase, gridMask, mulberry32, sampleMask, scatter, stickyTop, storyPhase } from './morph';

describe('mulberry32', () => {
  test('is deterministic per seed and stays in [0, 1)', () => {
    const a = mulberry32(7);
    const b = mulberry32(7);
    const values = Array.from({ length: 50 }, () => a());
    expect(values).toEqual(Array.from({ length: 50 }, () => b()));
    expect(values.every((v) => v >= 0 && v < 1)).toBe(true);
  });
});

describe('sampleMask', () => {
  test('places every point on a filled pixel', () => {
    const width = 4;
    const alpha = [0, 0, 0, 0, 0, 255, 0, 0, 0, 0, 0, 255];
    const points = sampleMask(alpha, width, 20, mulberry32(1));
    for (let i = 0; i < 20; i++) {
      const cell = Math.floor(points[i * 2 + 1]!) * width + Math.floor(points[i * 2]!);
      expect([5, 11]).toContain(cell);
    }
  });

  test('returns zeros instead of failing on an empty mask', () => {
    expect([...sampleMask([0, 0], 2, 2, mulberry32(1))]).toEqual([0, 0, 0, 0]);
  });
});

describe('gridMask', () => {
  test('fills every covered cell with a point on its centre', () => {
    const width = 8;
    const alpha = Array.from({ length: 64 }, (_, i) => (i % width < 4 ? 255 : 0));
    const points = gridMask(alpha, width, 4, 6, mulberry32(1));
    const seen = new Set<string>();
    for (let i = 0; i < 6; i++) seen.add(`${points[i * 2]},${points[i * 2 + 1]}`);
    expect([...seen].sort()).toEqual(['2,2', '2,6']);
  });

  test('returns zeros instead of failing on an empty mask', () => {
    expect([...gridMask([0, 0, 0, 0], 2, 2, 2, mulberry32(1))]).toEqual([0, 0, 0, 0]);
  });
});

describe('scatter', () => {
  test('spreads points inside the viewport', () => {
    const points = scatter(100, 300, 200, mulberry32(3));
    for (let i = 0; i < 100; i++) {
      expect(points[i * 2]).toBeLessThan(300);
      expect(points[i * 2 + 1]).toBeLessThan(200);
    }
  });
});

describe('stickyTop', () => {
  test('follows the section in, pins, then leaves with its end', () => {
    expect(stickyTop(300, 3000, 1000)).toBe(300);
    expect(stickyTop(-1200, 3000, 1000)).toBe(0);
    expect(stickyTop(-2400, 3000, 1000)).toBe(-400);
  });
});

describe('storyPhase', () => {
  const vh = 1000;
  const height = 4 * vh;

  test('dust gathers into the first shape while the section scrolls in', () => {
    expect(storyPhase(vh, height, vh, 4)).toEqual({ from: DUST, to: 0, t: 0 });
    expect(storyPhase(vh / 2, height, vh, 4)).toEqual({ from: DUST, to: 0, t: 0.5 });
  });

  test('morphs scene to scene while pinned', () => {
    expect(storyPhase(0, height, vh, 4)).toEqual({ from: 0, to: 1, t: 0 });
    const mid = storyPhase(-vh * 0.55, height, vh, 4);
    expect(mid.from).toBe(0);
    expect(mid.to).toBe(1);
    expect(mid.t).toBeCloseTo(1, 5);
    expect(storyPhase(-vh * 1.2, height, vh, 4).from).toBe(1);
  });

  test('holds the last shape, then breaks back into dust as it leaves', () => {
    expect(storyPhase(-3 * vh, height, vh, 4)).toEqual({ from: 2, to: 3, t: 1 });
    expect(storyPhase(-3.5 * vh, height, vh, 4)).toEqual({ from: 3, to: DUST, t: 0.5 });
  });
});

describe('flowPhase', () => {
  test('forms as the section rises into view', () => {
    expect(flowPhase(1000, 1000).t).toBe(0);
    expect(flowPhase(300, 1000).t).toBe(1);
  });
});
