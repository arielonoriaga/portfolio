export interface Beat {
  readonly dur: number;
  readonly hold?: number;
  readonly delay?: number;
}

export interface BeatState {
  readonly current: number;
  readonly p: readonly number[];
  readonly since: readonly number[];
}

const PAST_CATCH_UP = 3;
const FUTURE_REWIND = 2.4;

export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

export function initialBeatState(count: number, current = 0): BeatState {
  return { current, p: Array(count).fill(0), since: Array(count).fill(0) };
}

export function settledBeatState(count: number): BeatState {
  return { current: count - 1, p: Array(count).fill(1), since: Array(count).fill(Infinity) };
}

export function stepBeats(state: BeatState, beats: readonly Beat[], dt: number): BeatState {
  const p = state.p.map((value, i) => {
    const beat = beats[i]!;
    if (i > state.current) return Math.max(0, value - (dt / beat.dur) * FUTURE_REWIND);
    if (state.since[i]! + dt < (beat.delay ?? 0)) return value;
    const rate = i < state.current ? PAST_CATCH_UP : 1;
    return Math.min(1, value + (dt / beat.dur) * rate);
  });
  const since = state.since.map((value, i) => (i <= state.current ? value + dt : 0));
  return { current: state.current, p, since };
}

export function beatFinished(state: BeatState, beats: readonly Beat[], index: number): boolean {
  const beat = beats[index]!;
  return state.since[index]! >= (beat.delay ?? 0) + beat.dur + (beat.hold ?? 0);
}

export function autoAdvance(state: BeatState, beats: readonly Beat[]): BeatState {
  const last = beats.length - 1;
  if (state.current >= last || !beatFinished(state, beats, state.current)) return state;
  return { ...state, current: state.current + 1 };
}

export function isSettled(state: BeatState, beats: readonly Beat[]): boolean {
  return state.current === beats.length - 1 && state.p.every((v) => v === 1);
}

export function enterThreshold(height: number, viewport: number, preferred = 0.25): number {
  if (height <= 0) return preferred;
  return Math.min(preferred, (viewport * preferred) / height);
}

export function parseDeclaredBeats(json: string | undefined): Beat[] {
  if (!json) return [];
  try {
    const parsed: unknown = JSON.parse(json);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((b): b is Beat => typeof b?.dur === 'number' && b.dur > 0);
  } catch {
    return [];
  }
}

export function scrubbedBeats(progress: number, count: number): number[] {
  return Array.from({ length: count }, (_, i) => clamp01(clamp01(progress) * count - i));
}

export function stickyScrollProgress(top: number, height: number, viewport: number): number {
  const travel = height - viewport;
  return travel <= 0 ? (top <= 0 ? 1 : 0) : clamp01(-top / travel);
}

const SCRUB_SNAP = 0.0005;

export function smoothToward(current: number, target: number, dt: number, rate: number, snap = SCRUB_SNAP): number {
  const next = current + (target - current) * (1 - Math.exp(-rate * dt));
  return Math.abs(target - next) < snap ? target : next;
}

export function activeBeat(p: readonly number[]): number {
  let index = 0;
  p.forEach((value, i) => {
    if (value > 0) index = i;
  });
  return index;
}
