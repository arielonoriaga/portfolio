export const STORY_MODE = { SCRUB: 'scrub', LIST: 'list' } as const;
export type StoryMode = (typeof STORY_MODE)[keyof typeof STORY_MODE];

export const STORY_MIN_WIDTH = 1025;
export const STORY_MIN_HEIGHT = 640;

export function storyMode(width: number, height: number, reducedMotion = false): StoryMode {
  return !reducedMotion && width >= STORY_MIN_WIDTH && height >= STORY_MIN_HEIGHT ? STORY_MODE.SCRUB : STORY_MODE.LIST;
}
