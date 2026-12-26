export type PreviewType = 'tardi' | 'dendro' | 'xchat' | 'meow' | 'isthatcat';

/** Every project has a colour of its own, for its name in the list and on its page. The colours are in global.css */
export const PROJECT_COLOR: Record<PreviewType, string> = {
  tardi: 'var(--tardi)',
  dendro: 'var(--dendro)',
  isthatcat: 'var(--isthatcat)',
  xchat: 'var(--xchat)',
  meow: 'var(--meow)',
};

/** How far it is, in words */
export const statusLabel = ({ status, year }: { status: 'shipped' | 'wip' | 'upcoming'; year: string }) =>
  status === 'wip' ? 'building' : status === 'upcoming' ? 'up next' : `finished ${year}`;
