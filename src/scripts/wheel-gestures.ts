// Tells one swipe on a trackpad from the next, so that every swipe is one step on the home page, however fast they come.
//
// A swipe arrives as a stream of small moves that gets faster, and glides on for up to a second after the fingers are gone.
// So the first few pixels make the step, and the rest of that glide has to be ignored. A new swipe shows in the middle of an
// old glide by getting clearly faster again, by turning round, or by coming after a pause.
// A mouse wheel has no glide: every notch is one step.

export interface Move {
  dy: number;
  /** when it happened, in ms */
  at: number;
  /** a notch of a mouse wheel */
  notch: boolean;
}

/** two steps closer than this can't be told from one shaky hand */
const APART = 130;
const PAUSE = 90;
const START = 12;
/** how much a glide has to slow down, and then speed up again, to be a new swipe */
const DIP = 0.6;
const RISE = 1.5;
/** over how many ms the speed is evened out */
const EVEN = 18;

export function wheelGestures() {
  let last = -1e9; // when the last move came
  let stepped = -1e9; // and the last step
  let dir = 0;
  let way = 0; // how far this swipe went
  let used = false; // it has made its step
  let speed = 0; // px per ms, evened out
  let peak = 0;
  let low = 0; // the slowest since the peak

  /** 1 or -1 if this move makes a step, or else 0 */
  return ({ dy, at, notch }: Move): number => {
    if (Math.abs(dy) < 0.5) return 0;
    const to = Math.sign(dy);
    const gap = at - last;
    last = at;

    // the moves of a glide are never this far apart, so one that only looks like a notch isn't taken for one
    if (notch && gap > 25) {
      used = true; // whatever comes after it isn't a swipe that is still waiting
      dir = to;
      if (at - stepped < APART) return 0;
      stepped = at;
      return to;
    }

    // moves that were held up arrive as one big one, so what counts is the speed and not the size
    const now = Math.abs(dy) / Math.min(PAUSE, Math.max(8, gap));
    const fresh = gap > PAUSE || to !== dir;
    speed = fresh ? now : speed + (now - speed) * (1 - Math.exp(-gap / EVEN));
    const faster = used && at - stepped >= APART && low < peak * DIP && speed > 0.55 && speed > low * RISE;
    if (fresh || faster) {
      dir = to;
      way = 0;
      used = false;
      peak = low = speed;
    } else if (speed > peak) peak = low = speed;
    else low = Math.min(low, speed);

    if (used) return 0;
    way += Math.abs(dy);
    if (way < START) return 0;
    used = true;
    stepped = at;
    peak = low = speed;
    return to;
  };
}
