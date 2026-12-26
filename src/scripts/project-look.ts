export type PreviewType = 'tardi' | 'dendro' | 'xchat' | 'meow' | 'isthatcat';

/** Every project has a colour of its own, for its name in the list and on its page */
export const PROJECT_COLOR: Record<PreviewType, string> = {
  tardi: 'var(--peach)',
  dendro: 'var(--teal)',
  isthatcat: 'var(--pink)',
  xchat: 'var(--mauve)',
  meow: 'var(--green)',
};
