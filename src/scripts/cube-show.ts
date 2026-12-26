// The cube scrambles and solves itself once per visit. The cat on the same page waits until that is over.
let state: 'waiting' | 'playing' | 'over' = 'waiting';
let done: () => void;
const over = new Promise<void>((resolve) => (done = resolve));

export const cubeShow = {
  over,
  get state() {
    return state;
  },
  start: () => (state = 'playing'),
  end: () => {
    state = 'over';
    done();
  },
};
