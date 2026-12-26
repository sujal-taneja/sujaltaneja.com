const on = () => document.documentElement.classList.contains('blueprint-mode');

/** Turns blueprint mode on or off, and says how it works */
export function toggleBlueprint() {
  document.documentElement.classList.toggle('blueprint-mode');
  try {
    // the theme script in Base.astro reads it before the page is drawn
    if (on()) sessionStorage.setItem('blueprint', '1');
    else sessionStorage.removeItem('blueprint');
  } catch {}
  // the cube, the cursors and the browser's own bar follow the new colours
  window.__setTheme?.(document.documentElement.dataset.theme!, { persist: false, transition: true });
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

declare global {
  interface Window {
    __setTheme?: (flavor: string, opts?: { persist?: boolean; transition?: boolean }) => void;
  }
}
