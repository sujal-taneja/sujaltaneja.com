// A part of the page that stays on the screen while you scroll through its stops.
// `track` is the tall box, `pin` the screen inside that stays. Every stop gets the same share of the way.
export const TOP = 61; // the top bar

const way = (track: Element, pin: Element) => track.getBoundingClientRect().height - pin.getBoundingClientRect().height;

/** Which stop the page is at. null where nothing stays, on very low screens */
export function stopAt(track: Element, pin: Element, stops: number) {
  const length = way(track, pin);
  if (length < 50) return null;
  const gone = TOP - track.getBoundingClientRect().top;
  return Math.min(stops - 1, Math.max(0, Math.floor((stops * gone) / length)));
}

/** Scrolls to the middle of a stop */
export function goToStop(track: Element, pin: Element, stops: number, stop: number) {
  const top = scrollY + track.getBoundingClientRect().top - TOP + (way(track, pin) * (stop + 0.5)) / stops;
  scrollTo({ top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
}
