import { describe, expect, test } from 'bun:test';
import {
  activeBeat,
  beatFinished,
  autoAdvance,
  enterThreshold,
  initialBeatState,
  isSettled,
  parseDeclaredBeats,
  scrubbedBeats,
  smoothToward,
  settledBeatState,
  stepBeats,
  stickyScrollProgress,
  type Beat,
} from './beats';

const BEATS: Beat[] = [{ dur: 1 }, { dur: 2, delay: 0.5 }, { dur: 1, hold: 1 }];

function run(beats: Beat[], seconds: number, dt = 0.05) {
  let state = initialBeatState(beats.length);
  for (let t = 0; t < seconds; t += dt) state = autoAdvance(stepBeats(state, beats, dt), beats);
  return state;
}

describe('stepBeats', () => {
  test('only the current beat progresses at its own duration', () => {
    const state = stepBeats(initialBeatState(3), BEATS, 0.5);
    expect(state.p).toEqual([0.5, 0, 0]);
  });

  test('a delayed beat waits before progressing', () => {
    const state = stepBeats(initialBeatState(3, 1), BEATS, 0.25);
    expect(state.p[1]).toBe(0);
  });

  test('past beats catch up three times faster when skipped', () => {
    const state = stepBeats(initialBeatState(3, 2), BEATS, 0.1);
    expect(state.p[0]).toBeCloseTo(0.3);
  });

  test('beats after the current one rewind', () => {
    const forward = { current: 0, p: [1, 1, 0], since: [5, 5, 0] };
    const state = stepBeats(forward, BEATS, 0.1);
    expect(state.p[1]).toBeCloseTo(1 - (0.1 / 2) * 2.4);
  });

  test('does not mutate the input state', () => {
    const before = initialBeatState(3);
    stepBeats(before, BEATS, 0.5);
    expect(before.p).toEqual([0, 0, 0]);
  });
});

describe('autoAdvance', () => {
  test('plays the whole sequence and settles', () => {
    const state = run(BEATS, 8);
    expect(state.current).toBe(2);
    expect(isSettled(state, BEATS)).toBe(true);
  });

  test('holds a beat for its hold time before moving on', () => {
    const state = run([{ dur: 1, hold: 2 }, { dur: 1 }], 2);
    expect(state.current).toBe(0);
  });

  test('settled state reports every beat complete', () => {
    expect(isSettled(settledBeatState(3), BEATS)).toBe(true);
  });
});

describe('scroll scrubbing', () => {
  test('splits section progress evenly across beats', () => {
    expect(scrubbedBeats(0.5, 4)).toEqual([1, 1, 0, 0]);
    expect(scrubbedBeats(0.625, 4)).toEqual([1, 1, 0.5, 0]);
  });

  test('sticky progress runs from section top to its last viewport', () => {
    expect(stickyScrollProgress(100, 3000, 1000)).toBe(0);
    expect(stickyScrollProgress(-1000, 3000, 1000)).toBe(0.5);
    expect(stickyScrollProgress(-5000, 3000, 1000)).toBe(1);
  });

  test('a section no taller than the viewport flips at its top', () => {
    expect(stickyScrollProgress(-1, 800, 1000)).toBe(1);
  });

  test('active beat is the last one that started', () => {
    expect(activeBeat([1, 0.2, 0])).toBe(1);
    expect(activeBeat([0, 0, 0])).toBe(0);
  });
});

describe('enterThreshold', () => {
  test('keeps the preferred threshold for blocks shorter than the viewport', () => {
    expect(enterThreshold(600, 900)).toBe(0.25);
  });

  test('shrinks for tall blocks so a quarter viewport of overlap still triggers', () => {
    expect(enterThreshold(3000, 844)).toBeCloseTo(0.0703, 4);
  });

  test('handles an unmeasured block', () => {
    expect(enterThreshold(0, 844)).toBe(0.25);
  });
});

describe('parseDeclaredBeats', () => {
  test('reads beats declared in markup', () => {
    expect(parseDeclaredBeats('[{"dur":0.5},{"dur":1,"hold":0.2}]')).toEqual([{ dur: 0.5 }, { dur: 1, hold: 0.2 }]);
  });

  test('drops malformed input instead of throwing', () => {
    expect(parseDeclaredBeats('nope')).toEqual([]);
    expect(parseDeclaredBeats('{"dur":1}')).toEqual([]);
    expect(parseDeclaredBeats('[{"dur":0},{"x":1},null]')).toEqual([]);
    expect(parseDeclaredBeats(undefined)).toEqual([]);
  });
});

describe('engine edges', () => {
  test('past beats catch up relative to their own duration', () => {
    const state = stepBeats(initialBeatState(3, 2), [{ dur: 2 }, { dur: 2 }, { dur: 2 }], 0.1);
    expect(state.p[0]).toBeCloseTo(0.15);
  });

  test('beats after the current one keep no elapsed time', () => {
    const state = stepBeats(initialBeatState(3), BEATS, 0.5);
    expect(state.since).toEqual([0.5, 0, 0]);
  });

  test('a beat with delay and hold finishes only after both', () => {
    const beats: Beat[] = [{ dur: 1, delay: 0.5, hold: 0.5 }];
    expect(beatFinished({ current: 0, p: [1], since: [1.9] }, beats, 0)).toBe(false);
    expect(beatFinished({ current: 0, p: [1], since: [2] }, beats, 0)).toBe(true);
    expect(beatFinished({ current: 0, p: [1], since: [1] }, [{ dur: 1 }], 0)).toBe(true);
  });

  test('a sequence is unsettled until every beat completes and later ones stay at zero', () => {
    expect(isSettled({ current: 2, p: [1, 1, 0.5], since: [9, 9, 9] }, BEATS)).toBe(false);
    expect(isSettled({ current: 1, p: [1, 1, 0], since: [9, 9, 0] }, BEATS)).toBe(false);
    expect(isSettled({ current: 0, p: [1, 0, 0], since: [9, 0, 0] }, [{ dur: 1 }, { dur: 1 }, { dur: 1 }])).toBe(false);
  });

  test('a negative block height keeps the preferred threshold', () => {
    expect(enterThreshold(-10, 844)).toBe(0.25);
  });

  test('declared beats must carry a numeric duration', () => {
    expect(parseDeclaredBeats('[{"dur":"1"},{"dur":1}]')).toEqual([{ dur: 1 }]);
    expect(parseDeclaredBeats('[null,{"dur":1}]')).toEqual([{ dur: 1 }]);
  });

  test('a section exactly one viewport tall flips at its top', () => {
    expect(stickyScrollProgress(0, 1000, 1000)).toBe(1);
    expect(stickyScrollProgress(1, 1000, 1000)).toBe(0);
    expect(stickyScrollProgress(-0.5, 1001, 1000)).toBe(0.5);
  });
});

describe('smoothToward', () => {
  test('moves part of the way toward the target each frame', () => {
    const next = smoothToward(0, 1, 1 / 60, 8);
    expect(next).toBeGreaterThan(0.1);
    expect(next).toBeLessThan(0.15);
  });

  test('closes the gap fast enough to keep up with scrolling', () => {
    let shown = 0;
    for (let frame = 0; frame < 18; frame++) shown = smoothToward(shown, 1, 1 / 60, 8);
    expect(shown).toBeGreaterThan(0.9);
  });

  test('snaps onto the target once the gap is invisible', () => {
    expect(smoothToward(0.9999, 1, 1 / 60, 8)).toBe(1);
    expect(smoothToward(0.5, 0.5, 1 / 60, 8)).toBe(0.5);
  });

  test('also follows backwards', () => {
    expect(smoothToward(1, 0, 1 / 60, 8)).toBeLessThan(1);
  });
});
