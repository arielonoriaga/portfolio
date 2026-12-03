import {
  activeBeat,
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
} from '../data/beats';

const MAX_FRAME_SECONDS = 0.1;

export const prefersReducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function writeBeats(root: HTMLElement, p: readonly number[]): void {
  p.forEach((value, i) => root.style.setProperty(`--b${i}`, value.toFixed(4)));
  root.dataset.beat = String(activeBeat(p));
}

export function playBeats(root: HTMLElement, beats: readonly Beat[], threshold: number): () => void {
  if (prefersReducedMotion()) {
    writeBeats(root, settledBeatState(beats.length).p);
    return () => {};
  }

  let state = initialBeatState(beats.length);
  let frame = 0;
  let last = 0;
  writeBeats(root, state.p);

  const tick = (now: number) => {
    const dt = Math.min(MAX_FRAME_SECONDS, (now - last) / 1000);
    last = now;
    state = autoAdvance(stepBeats(state, beats, dt), beats);
    writeBeats(root, state.p);
    frame = isSettled(state, beats) ? 0 : requestAnimationFrame(tick);
  };

  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry?.isIntersecting || frame) return;
      observer.disconnect();
      last = performance.now();
      frame = requestAnimationFrame(tick);
    },
    { threshold },
  );
  observer.observe(root);

  return () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
  };
}

export interface Scrub {
  readonly stop: () => void;
  readonly snap: () => void;
}

const SCRUB_FOLLOW_RATE = 8;

export function scrubBeats(root: HTMLElement, count: number, onFrame?: (p: readonly number[]) => void): Scrub {
  let frame = 0;
  let last = 0;
  let inView = false;
  let top = 0;
  let height = 0;
  let shown = 0;

  const measure = () => {
    const rect = root.getBoundingClientRect();
    top = rect.top + scrollY;
    height = rect.height;
  };
  const target = () => stickyScrollProgress(top - scrollY, height, innerHeight);
  const render = (progress: number) => {
    const p = scrubbedBeats(progress, count);
    writeBeats(root, p);
    onFrame?.(p);
  };
  const tick = (now: number) => {
    const goal = target();
    const dt = Math.min(MAX_FRAME_SECONDS, (now - last) / 1000);
    last = now;
    shown = smoothToward(shown, goal, dt, SCRUB_FOLLOW_RATE);
    render(shown);
    frame = shown === goal ? 0 : requestAnimationFrame(tick);
  };
  const schedule = () => {
    if (!inView || frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };
  const snap = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    measure();
    shown = target();
    render(shown);
  };
  const remeasure = () => {
    measure();
    schedule();
  };

  const observer = new IntersectionObserver(([entry]) => {
    inView = entry?.isIntersecting ?? false;
    snap();
  });
  const layout = new ResizeObserver(remeasure);
  observer.observe(root);
  layout.observe(document.body);
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', remeasure, { passive: true });
  snap();

  return {
    snap,
    stop: () => {
      observer.disconnect();
      layout.disconnect();
      removeEventListener('scroll', schedule);
      removeEventListener('resize', remeasure);
      cancelAnimationFrame(frame);
    },
  };
}

const DEFAULT_THRESHOLD = 0.25;

export function initDeclaredBeats(scope: ParentNode = document): () => void {
  const stops = [...scope.querySelectorAll<HTMLElement>('[data-beats-play]')].flatMap((root) => {
    const beats = parseDeclaredBeats(root.dataset.beatsPlay);
    if (!beats.length) return [];
    return [playBeats(root, beats, enterThreshold(root.offsetHeight, innerHeight, DEFAULT_THRESHOLD))];
  });
  return () => stops.forEach((stop) => stop());
}
