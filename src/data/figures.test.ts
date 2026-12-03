import { describe, expect, test } from 'bun:test';
import { dotGrid, gatherOffsets, orbit, percentOf, speedupValue, splitList } from './figures';

describe('dotGrid', () => {
  test('draws exactly one dot per item in a wide block', () => {
    const grid = dotGrid(915);
    expect(grid).toEqual({ cols: 61, fullRows: 15, rest: 0 });
    const migrations = dotGrid(481);
    expect(migrations.cols * migrations.fullRows + migrations.rest).toBe(481);
    expect(migrations.cols).toBeGreaterThan(migrations.fullRows);
  });

  test('draws nothing for an empty count', () => {
    expect(dotGrid(0)).toEqual({ cols: 0, fullRows: 0, rest: 0 });
    expect(dotGrid(-3)).toEqual({ cols: 0, fullRows: 0, rest: 0 });
  });

  test('a single item is one dot in a partial row', () => {
    expect(dotGrid(1)).toEqual({ cols: 2, fullRows: 0, rest: 1 });
  });
});

describe('gatherOffsets', () => {
  test('points every tile back to the middle of its grid', () => {
    const offsets = gatherOffsets(30, 6);
    expect(offsets).toHaveLength(30);
    expect(offsets[0]).toEqual({ dx: 2.5, dy: 2 });
    expect(offsets[29]).toEqual({ dx: -2.5, dy: -2 });
    expect(offsets.reduce((s, o) => s + o.dx, 0)).toBe(0);
  });
});

describe('orbit', () => {
  test('starts at the top and goes clockwise around the box', () => {
    expect(orbit(0, 4)).toEqual({ x: 50, y: 0 });
    expect(orbit(1, 4)).toEqual({ x: 100, y: 50 });
    expect(orbit(2, 4)).toEqual({ x: 50, y: 100 });
  });
});

describe('percentOf', () => {
  test('scales against the largest value', () => {
    expect(percentOf(5.55, 48.04)).toBe(11.6);
    expect(percentOf(48.04, 48.04)).toBe(100);
    expect(percentOf(24.02, 48.04)).toBe(50);
    expect(percentOf(0.25, 0.5)).toBe(50);
    expect(percentOf(3, 0)).toBe(0);
  });
});

describe('speedupValue', () => {
  test('reads the factor from a speedup label', () => {
    expect(speedupValue('8.7×')).toBe(8.7);
    expect(speedupValue('n/a')).toBe(0);
  });
});

describe('splitList', () => {
  test('turns a dotted skill line into chips', () => {
    expect(splitList('Rust (Axum) · Go ·  Python')).toEqual(['Rust (Axum)', 'Go', 'Python']);
  });
});
