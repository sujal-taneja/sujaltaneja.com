// The cube scrambles and solves itself once per visit
let state: 'waiting' | 'playing' | 'over' = 'waiting';

export const cubeShow = {
  get state() {
    return state;
  },
  start: () => (state = 'playing'),
  end: () => (state = 'over'),
};
