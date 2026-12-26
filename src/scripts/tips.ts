// One tooltip for the whole site instead of the browser's own. In the markup:
//   data-tip="words"        what it says. Changing it while it's open changes the tooltip too
//   data-tip-keys="g t"     keys shown after the words, mod is ⌘ or Ctrl
//   data-tip-side="left"    above by default, or below when there's no room
//   data-tip-cut            only when the text is cut off
//   data-tip-stay           stays after a click, for buttons whose words change
const HOST = '[data-tip]';
const GAP = 9; // to the thing it belongs to
const EDGE = 8; // to the edge of the window
const FIRST = 260; // ms before the first one, the next ones come at once
const KEYS: Record<string, string> = { left: '←', right: '→' };

let tip: HTMLElement | undefined;
let host: HTMLElement | null = null;
let timer = 0;
let closedAt = 0;

const canHover = matchMedia('(hover: hover) and (pointer: fine)');
const key = (name: string) => (name === 'mod' ? (document.documentElement.hasAttribute('data-mac') ? '⌘' : 'ctrl') : (KEYS[name] ?? name));

function element() {
  if (!tip) {
    tip = document.createElement('div');
    tip.className = 'tip';
    tip.setAttribute('aria-hidden', 'true'); // what it says is in the label of its host too
    if ('popover' in tip) tip.popover = 'manual'; // over dialogs as well
  }
  if (!tip.isConnected) document.body.append(tip);
  return tip;
}

function fill() {
  const box = element();
  const words = document.createElement('span');
  words.textContent = host!.dataset.tip!;
  const keys = (host!.dataset.tipKeys ?? '').split(' ').filter(Boolean);
  box.replaceChildren(
    ...(words.textContent ? [words] : []),
    ...keys.map((name) => Object.assign(document.createElement('kbd'), { textContent: key(name) }))
  );
}

function place() {
  const box = element();
  const at = host!.getBoundingClientRect();
  const { offsetWidth: w, offsetHeight: h } = box;
  const wide = document.documentElement.clientWidth;
  let side = host!.dataset.tipSide ?? 'top';
  if (side === 'left' && at.left - w - GAP < EDGE) side = 'top';
  if (side === 'top' && at.top - h - GAP < EDGE) side = 'bottom';
  const middle = at.left + at.width / 2;
  const x = side === 'left' ? at.left - w - GAP : Math.min(Math.max(middle - w / 2, EDGE), wide - w - EDGE);
  const y = side === 'left' ? at.top + at.height / 2 - h / 2 : side === 'top' ? at.top - h - GAP : at.bottom + GAP;
  box.dataset.side = side;
  box.style.left = `${Math.round(x)}px`;
  box.style.top = `${Math.round(y)}px`;
  // the point stays on its host when the window's edge pushes the words aside
  box.style.setProperty('--point', `${Math.min(Math.max(middle - x, 12), w - 12)}px`);
}

const changes = new MutationObserver(() => {
  if (!host?.dataset.tip) return close();
  fill();
  place();
});

function open(el: HTMLElement) {
  if (!el.isConnected || (!el.dataset.tip && !el.dataset.tipKeys)) return;
  if ('tipCut' in el.dataset && el.scrollWidth <= el.clientWidth + 1) return;
  host = el;
  fill();
  const box = element();
  box.showPopover?.();
  box.toggleAttribute('data-open', true); // it has no size before that
  place();
  changes.disconnect();
  changes.observe(el, { attributes: true, attributeFilter: ['data-tip', 'data-tip-keys'] });
}

function close() {
  clearTimeout(timer);
  if (!host) return;
  host = null;
  closedAt = performance.now();
  changes.disconnect();
  tip?.removeAttribute('data-open');
  if (tip?.isConnected) tip.hidePopover?.();
}

const hostOf = (target: EventTarget | null) => (target instanceof Element ? target.closest<HTMLElement>(HOST) : null);

document.addEventListener('pointerover', (e) => {
  if (e.pointerType !== 'mouse' || !canHover.matches) return;
  const next = hostOf(e.target);
  if (next === host) return;
  close();
  if (next) timer = window.setTimeout(open, performance.now() - closedAt < 300 ? 0 : FIRST, next);
});
document.documentElement.addEventListener('pointerleave', close);
document.addEventListener('focusin', (e) => {
  const next = hostOf(e.target);
  if (next?.matches(':focus-visible')) {
    close();
    open(next);
  }
});
document.addEventListener('focusout', close);
document.addEventListener('click', (e) => {
  const el = hostOf(e.target);
  if (!el || !('tipStay' in el.dataset)) close();
});
document.addEventListener('keydown', (e) => e.key === 'Escape' && close());
addEventListener('scroll', close, { passive: true, capture: true });
addEventListener('resize', close);
document.addEventListener('astro:before-swap', close);
