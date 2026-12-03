import { describe, expect, test } from 'bun:test';
import { scrubbedBeats } from './beats';
import { activeScene, kineticWords, sceneLabel, sceneScrollProgress, storyRootVars, storyVars } from './story';
import { storyMode } from './story-mode';

describe('storyMode', () => {
  test('pins stories only on roomy desktop viewports', () => {
    expect(storyMode(1440, 900)).toBe('scrub');
    expect(storyMode(1024, 900)).toBe('list');
    expect(storyMode(1440, 600)).toBe('list');
    expect(storyMode(390, 844)).toBe('list');
  });
});

describe('scenes', () => {
  test('a scene becomes active halfway through the scroll into it', () => {
    expect(activeScene([0, 0, 0])).toBe(0);
    expect(activeScene([0.49, 0, 0])).toBe(0);
    expect(activeScene([1, 0.5, 0])).toBe(2);
    expect(activeScene([1, 1, 1])).toBe(3);
  });

  test('scrolling to a scene lands where it is fully shown', () => {
    const count = 7;
    for (let i = 0; i < count; i++) {
      const p = scrubbedBeats(sceneScrollProgress(i, count), count - 1);
      expect(activeScene(p)).toBe(i);
      if (i > 0) expect(p[i - 1]).toBeGreaterThan(0.9);
      if (i < count - 1) expect(p[i]).toBe(0);
    }
  });

  test('labels scenes as a zero-padded counter', () => {
    expect(sceneLabel(0, 7)).toBe('01 / 07');
    expect(sceneLabel(6, 7)).toBe('07 / 07');
  });
});

describe('storyVars', () => {
  test('first scene is entered from the start and last scene never exits', () => {
    expect(storyVars(0, 3)).toBe('--in: 1; --out: var(--b0, 0)');
    expect(storyVars(1, 3)).toBe('--in: var(--b0, 1); --out: var(--b1, 0)');
    expect(storyVars(2, 3)).toBe('--in: var(--b1, 1); --out: 0');
  });

  test('root vars size the pinned track and average progress', () => {
    expect(storyRootVars(3)).toBe('--story-n: 3; --story-progress: calc((var(--b0, 0) + var(--b1, 0)) / 2)');
    expect(storyRootVars(1, 4)).toContain('--story-n: 5');
  });
});

describe('kineticWords', () => {
  test('splits into words of indexed characters across the whole line', () => {
    const words = kineticWords('Hola  vos');
    expect(words.map((w) => w.map((c) => c.char).join(''))).toEqual(['Hola', 'vos']);
    expect(words[1]![0]!.index).toBe(4);
  });
});

describe('boundaries', () => {
  test('the smallest scrub viewport pins stories', () => {
    expect(storyMode(1025, 640)).toBe('scrub');
  });

  test('a single scene never scrolls', () => {
    expect(sceneScrollProgress(0, 1)).toBe(0);
    expect(sceneScrollProgress(1, 2)).toBeCloseTo(0.95);
  });

  test('a one-scene story still divides by one', () => {
    expect(storyRootVars(1)).toBe('--story-n: 1; --story-progress: calc((0) / 1)');
  });
});
