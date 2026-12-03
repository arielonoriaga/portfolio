import { STORY_MODE, storyMode } from '../data/story-mode';
import { activeScene, sceneLabel, sceneScrollProgress } from '../data/story';
import { scrubBeats } from './beats';

function resetStory(root: HTMLElement, steps: number): void {
  for (let i = 0; i < steps; i++) root.style.removeProperty(`--b${i}`);
  delete root.dataset.beat;
  delete root.dataset.storyIndex;
  delete root.dataset.storyReady;
  root.querySelectorAll('[data-story-scene]').forEach((scene) => {
    scene.removeAttribute('data-active');
    scene.removeAttribute('data-near');
  });
}

function mountStory(root: HTMLElement): () => void {
  const scenes = [...root.querySelectorAll<HTMLElement>('[data-story-scene]')];
  const stops = scenes.length ? scenes : [...root.querySelectorAll<HTMLElement>('[data-story-step]')];
  const steps = Number(root.dataset.storyBeats) || Math.max(1, scenes.length - 1);
  const count = root.querySelector<HTMLElement>('[data-story-count]');
  const name = root.querySelector<HTMLElement>('[data-story-name]');
  let active = -1;

  const setActive = (index: number) => {
    if (index === active) return;
    active = index;
    root.dataset.storyIndex = String(index);
    scenes.forEach((scene, i) => {
      scene.toggleAttribute('data-active', i === index);
      scene.toggleAttribute('data-near', Math.abs(i - index) <= 1);
    });
    if (count) count.textContent = sceneLabel(index, scenes.length);
    if (name) name.textContent = scenes[index]?.dataset.storyLabel ?? '';
  };

  const onFocusIn = (event: FocusEvent) => {
    const target = event.target as Element | null;
    if (!target?.matches(':focus-visible')) return;
    const stop = stops.find((s) => s.contains(target));
    const index = stop ? stops.indexOf(stop) : -1;
    if (index === -1 || (scenes.length && index === active)) return;
    const progress = sceneScrollProgress(index, stops.length);
    const rect = root.getBoundingClientRect();
    scrollTo({ top: Math.round(rect.top + scrollY + (rect.height - innerHeight) * progress), behavior: 'instant' });
    scrub.snap();
  };

  const scrub = scrubBeats(root, steps, (p) => {
    if (scenes.length) setActive(activeScene(p));
  });
  root.addEventListener('focusin', onFocusIn);
  root.dataset.storyReady = '';
  return () => {
    scrub.stop();
    root.removeEventListener('focusin', onFocusIn);
    resetStory(root, steps);
  };
}

export function initStories(scope: ParentNode = document): () => void {
  const html = document.documentElement;
  const roots = [...scope.querySelectorAll<HTMLElement>('[data-story]')];
  let stops: Array<() => void> = [];

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const currentMode = () => storyMode(innerWidth, innerHeight, motion.matches);

  const mount = () => {
    stops.forEach((stop) => stop());
    const mode = currentMode();
    html.dataset.storyMode = mode;
    stops = mode === STORY_MODE.SCRUB ? roots.map(mountStory) : [];
  };
  const onChange = () => {
    if (currentMode() !== html.dataset.storyMode) mount();
  };

  mount();
  addEventListener('resize', onChange, { passive: true });
  motion.addEventListener('change', onChange);
  return () => {
    stops.forEach((stop) => stop());
    removeEventListener('resize', onChange);
    motion.removeEventListener('change', onChange);
  };
}
