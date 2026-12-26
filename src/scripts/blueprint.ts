const on = () => document.documentElement.classList.contains('blueprint-mode');

/** Turns blueprint mode on or off, and says how it works */
export function toggleBlueprint() {
  document.documentElement.classList.toggle('blueprint-mode');
  const how = matchMedia('(hover: none)').matches ? 'tap anything to measure it' : 'hover to measure, x to exit';
  document.dispatchEvent(new CustomEvent('site-toast', { detail: on() ? `blueprint on · ${how}` : 'blueprint off' }));
}

/** Calls back now and on every switch, wherever it was switched */
export function watchBlueprint(run: (isOn: boolean) => void) {
  run(on());
  const watch = new MutationObserver(() => run(on()));
  watch.observe(document.documentElement, { attributeFilter: ['class'] });
  return () => watch.disconnect();
}
