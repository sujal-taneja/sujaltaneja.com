// Strict one-by-one step scrolling for the blueprint home page.
// Stops: [mobile top] -> Cube 1 -> Cube 2 -> Cube 3 -> Work (and Work bottom on short phones) -> Project 1..3 -> Notes/Radio/Footer.
// Fixes:
// - Never hijacks Space on focused buttons/links/summary, never scrolls behind open modals
// - Handles BOTH discrete notched mouse wheels (without deadlocking) and two-finger trackpad inertia tails
// - Respects pinch-zoom, horizontal RadioStrip drags ([data-strip]/[data-dial]), and assembled cube drags ([data-together])
// - Supports Home/End even mid-animation, guards held ArrowDown/Up repeats, and renders a subtle CAD step rail on desktop.
import { TOP, stopAt } from './pinned';

interface StopDef {
  y: number;
  label: string;
}

function docTop(el: Element): number {
  return window.scrollY + el.getBoundingClientRect().top;
}

function stopY(track: Element, pin: Element, count: number, index: number): number {
  const way = track.getBoundingClientRect().height - pin.getBoundingClientRect().height;
  return Math.max(0, Math.round(docTop(track) - TOP + (way * (index + 0.5)) / count));
}

export function initHomeSteps(): void {
  const hero = document.querySelector<HTMLElement>('[data-hero]');
  const work = document.querySelector<HTMLElement>('.sec.work');
  const projects = document.querySelector<HTMLElement>('[data-projects]');
  const last = document.querySelector<HTMLElement>('.last');
  if (!hero || !work || !projects || !last) return;
  if (hero.dataset.stepsBound === '1') return;
  hero.dataset.stepsBound = '1';

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const wide = matchMedia('(min-width: 1024px)');
  const gone = new AbortController();
  const { signal } = gone;

  const heroStays = (): [Element, Element] =>
    wide.matches
      ? [hero, hero.querySelector('[data-pin]')!]
      : [hero.querySelector('[data-track]')!, hero.querySelector('[data-stage]')!];

  const projectsPin = projects.querySelector('[data-pin]')!;
  const projectRows = [...projects.querySelectorAll<HTMLElement>('[data-stop]')];
  const projectCount = projectRows.length;

  const measurePinned = (): boolean => {
    if (calm.matches) return false;
    const [hTrack, hPin] = heroStays();
    return stopAt(hTrack, hPin, 3) !== null && stopAt(projects, projectsPin, projectCount) !== null;
  };

  // Measured once and again after a resize. Doing it on every scroll event made the page stutter
  let measured: StopDef[] | undefined;
  let pinned: boolean | undefined;
  const forget = () => {
    measured = undefined;
    pinned = undefined;
  };
  const isPinnedActive = () => (pinned ??= measurePinned());
  const getStops = () => (measured ??= measureStops());
  const sizes = new ResizeObserver(forget);
  for (const part of [hero, work, projects, last]) sizes.observe(part);
  signal.addEventListener('abort', () => sizes.disconnect());
  calm.addEventListener('change', forget, { signal });

  const measureStops = (): StopDef[] => {
    const [hTrack, hPin] = heroStays();
    const raw: StopDef[] = [];

    if (!wide.matches && docTop(hTrack) - TOP > 80) {
      raw.push({ y: 0, label: 'Intro' });
      raw.push({ y: stopY(hTrack, hPin, 3, 0), label: 'Cube · Work' });
    } else {
      raw.push({ y: 0, label: 'Cube · Work' });
    }
    raw.push({ y: stopY(hTrack, hPin, 3, 1), label: 'Cube · Projects' });
    raw.push({ y: stopY(hTrack, hPin, 3, 2), label: 'Cube · Notes' });

    const workTop = Math.max(0, Math.round(docTop(work) - TOP));
    raw.push({ y: workTop, label: 'Autodesk Work' });
    // On short phones where .sec.work is taller than the screen, add a second stop so copy & stack are never skipped
    if (work.offsetHeight > window.innerHeight - TOP + 8) {
      const workEnd = Math.max(0, Math.round(docTop(work) + work.offsetHeight - window.innerHeight + 12));
      raw.push({ y: workEnd, label: 'Autodesk Details' });
    }

    for (let i = 0; i < projectCount; i++) {
      const title = projectRows[i].querySelector('[data-name]')?.textContent?.trim() || `Project ${i + 1}`;
      raw.push({ y: stopY(projects, projectsPin, projectCount, i), label: title });
    }

    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    raw.push({ y: Math.min(maxScroll, Math.max(0, Math.round(docTop(last) - TOP))), label: 'Notes & Radio' });

    const clean: StopDef[] = [];
    for (const s of raw) {
      if (!clean.length || s.y > clean[clean.length - 1].y + 24) clean.push(s);
    }
    return clean;
  };

  let animRaf = 0;
  let animating = false;
  let targetIndex = -1;

  const stopAnim = () => {
    cancelAnimationFrame(animRaf);
    animating = false;
    targetIndex = -1;
  };

  const nearestStop = (stops: StopDef[]): number => {
    const y = window.scrollY;
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < stops.length; i++) {
      const d = Math.abs(stops[i].y - y);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    return best;
  };

  // ---- Subtle CAD progress rail on the right edge (desktop >= 1160px) ----
  const rail = document.createElement('nav');
  rail.className = 'step-rail';
  rail.setAttribute('aria-label', 'Page sections');
  document.body.append(rail);

  let railButtons: HTMLButtonElement[] = [];
  let railAt = -1;
  const renderRail = () => {
    if (!isPinnedActive()) {
      rail.hidden = true;
      return;
    }
    rail.hidden = false;
    const stops = getStops();
    if (railButtons.length !== stops.length) {
      railAt = -1;
      rail.innerHTML = '';
      railButtons = stops.map((s, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'step-tick';
        btn.setAttribute('aria-label', `Jump to ${s.label}`);
        btn.dataset.tip = s.label;
        btn.dataset.tipSide = 'left';
        btn.addEventListener('click', () => {
          const curStops = getStops();
          if (curStops[idx]) {
            targetIndex = idx;
            scrollToY(curStops[idx].y, 380);
          }
        });
        rail.append(btn);
        return btn;
      });
    }
    const active = animating && targetIndex >= 0 ? targetIndex : nearestStop(stops);
    if (active === railAt) return;
    railAt = active;
    railButtons.forEach((btn, i) => {
      btn.classList.toggle('is-on', i === active);
      btn.setAttribute('aria-current', i === active ? 'step' : 'false');
    });
  };

  const scrollToY = (to: number, duration = 380) => {
    cancelAnimationFrame(animRaf);
    const from = window.scrollY;
    const diff = to - from;
    if (Math.abs(diff) < 2) {
      animating = false;
      renderRail();
      return;
    }
    animating = true;
    renderRail();
    const t0 = performance.now();
    const ease = (t: number) => 1 - Math.pow(1 - t, 3);
    const tick = (now: number) => {
      if (signal.aborted) return;
      const t = Math.max(0, Math.min(1, (now - t0) / duration));
      window.scrollTo({ top: Math.round(from + diff * ease(t)), behavior: 'instant' });
      if (t < 1) {
        animRaf = requestAnimationFrame(tick);
      } else {
        animating = false;
        targetIndex = -1;
        lockedUntil = Math.max(lockedUntil, performance.now() + 110);
        renderRail();
      }
    };
    animRaf = requestAnimationFrame(tick);
  };

  // Cooldown + trackpad inertia-tail filter + discrete mouse-wheel support
  let lockedUntil = 0;
  let lastWheelTs = 0;
  let lastAbsDelta = 0;
  let wheelAcc = 0;
  let wheelAccDir = 0;
  let gestureConsumed = false;
  let gestureQuietTimer = 0;

  const step = (dir: 1 | -1): boolean => {
    const stops = getStops();
    if (!stops.length) return false;
    const lastStopY = stops[stops.length - 1].y;

    if (window.scrollY > lastStopY + 24) return false;

    const cur = animating && targetIndex >= 0 ? targetIndex : nearestStop(stops);
    const next = cur + dir;

    if (next >= stops.length) return false;
    if (next < 0) {
      scrollToY(0, 260);
      return true;
    }

    targetIndex = next;
    scrollToY(stops[next].y, 380);
    return true;
  };

  const hasOpenModal = (): boolean =>
    Boolean(document.querySelector('[role="dialog"][aria-modal="true"], dialog[open], [data-cmdk]'));

  const isIgnoredTarget = (target: EventTarget | null): boolean => {
    if (hasOpenModal()) return true;
    if (!(target instanceof Element)) return false;
    return Boolean(target.closest('[role="dialog"], dialog, [data-cmdk]'));
  };

  // ---- Wheel / Two-finger Trackpad ----
  window.addEventListener(
    'wheel',
    (e: WheelEvent) => {
      if (!isPinnedActive() || e.ctrlKey || isIgnoredTarget(e.target)) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.15) return;

      const stops = getStops();
      if (!stops.length) return;
      const lastStopY = stops[stops.length - 1].y;
      const dy = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY;
      if (Math.abs(dy) < 0.5) return;
      const dir: 1 | -1 = dy > 0 ? 1 : -1;

      if (window.scrollY > lastStopY + 24) return;
      if (dir > 0 && !animating && window.scrollY >= lastStopY - 12) return;

      e.preventDefault();

      const now = performance.now();
      const gap = now - lastWheelTs;
      const absD = Math.abs(dy);

      clearTimeout(gestureQuietTimer);
      const resetDelay = Math.max(140, lockedUntil - now + 60);
      gestureQuietTimer = window.setTimeout(() => {
        gestureConsumed = false;
        wheelAcc = 0;
        wheelAccDir = 0;
        lastAbsDelta = 0;
      }, resetDelay);

      // Recognize: (1) direction reversal, (2) discrete notched mouse wheel click, (3) soft or hard new scroll impulse
      const reversed = !animating && wheelAccDir !== 0 && dir !== wheelAccDir;
      const discreteWheel =
        !animating &&
        now >= lockedUntil &&
        (e.deltaMode !== 0 || (absD >= 72 && gap >= 40 && absD >= lastAbsDelta * 0.9));
      const reaccelerated = !animating && now >= lockedUntil && absD > Math.max(18, lastAbsDelta * 1.7) && gap > 30;

      if (reversed || discreteWheel || reaccelerated) {
        gestureConsumed = false;
        wheelAcc = 0;
      }

      lastWheelTs = now;
      lastAbsDelta = absD;

      if (animating || gestureConsumed || now < lockedUntil) return;

      wheelAccDir = dir;
      wheelAcc += dy;

      if (Math.abs(wheelAcc) >= 12) {
        gestureConsumed = true;
        wheelAcc = 0;
        lockedUntil = now + 420;
        step(dir);
      }
    },
    { passive: false, signal }
  );

  // ---- Mobile Touch Swipes (one flick = strictly one stop) ----
  let touchStartY = 0;
  let touchStartX = 0;
  let touchActive = false;
  let touchHandled = false;
  let touchDecidedVertical = false;
  let touchLockedUntil = 0;

  const resetTouch = () => {
    touchActive = false;
    touchHandled = false;
    touchDecidedVertical = false;
  };

  window.addEventListener(
    'touchstart',
    (e: TouchEvent) => {
      if (!isPinnedActive() || e.touches.length !== 1 || isIgnoredTarget(e.target)) return;
      // Don't hijack panning while user is pinch-zoomed in
      if (window.visualViewport && window.visualViewport.scale > 1.01) return;
      const el = e.target instanceof Element ? e.target : null;
      // Respect horizontal RadioStrip drags, and only skip cube canvas when cube is assembled for interactive play
      if (el?.closest('[data-strip], [data-dial]')) return;
      if (el?.closest('canvas') && hero.hasAttribute('data-together')) return;
      if (!getStops().length) return;
      touchStartY = e.touches[0].clientY;
      touchStartX = e.touches[0].clientX;
      touchActive = true;
      touchHandled = false;
      touchDecidedVertical = false;
    },
    { passive: true, signal }
  );

  window.addEventListener(
    'touchmove',
    (e: TouchEvent) => {
      if (!touchActive || e.touches.length !== 1) return;
      const stops = getStops();
      if (!stops.length) return;
      const lastStopY = stops[stops.length - 1].y;

      const dy = touchStartY - e.touches[0].clientY;
      const dx = touchStartX - e.touches[0].clientX;

      if (!touchDecidedVertical) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
        if (Math.abs(dx) > Math.abs(dy)) {
          touchActive = false;
          return;
        }
        touchDecidedVertical = true;
      }

      const dir: 1 | -1 = dy > 0 ? 1 : -1;
      if (window.scrollY > lastStopY + 24) {
        touchActive = false;
        return;
      }
      if (dir > 0 && !animating && window.scrollY >= lastStopY - 12) {
        touchActive = false;
        return;
      }

      e.preventDefault();

      const now = performance.now();
      if (!touchHandled && !animating && now >= touchLockedUntil && Math.abs(dy) >= 34) {
        touchHandled = true;
        touchLockedUntil = now + 520;
        step(dir);
      }
    },
    { passive: false, signal }
  );

  window.addEventListener('touchend', resetTouch, { passive: true, signal });
  window.addEventListener('touchcancel', resetTouch, { passive: true, signal });

  // ---- Keyboard Navigation (Arrow/Page/Space/Home/End) ----
  window.addEventListener(
    'keydown',
    (e: KeyboardEvent) => {
      if (!isPinnedActive() || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || isIgnoredTarget(e.target)) return;
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable) return;

      // Cancel any running step animation so Home/End jump cleanly to top/bottom
      if (e.key === 'Home' || e.key === 'End') {
        stopAnim();
        return;
      }

      // Never hijack Space on interactive controls (buttons, links, summaries)
      if (e.key === ' ' && el?.closest?.('button, a, [role="button"], [role="link"], summary')) return;

      let dir: 1 | -1 | 0 = 0;
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)) dir = 1;
      else if (e.key === 'ArrowUp' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey)) dir = -1;
      if (!dir) return;

      const stops = getStops();
      if (!stops.length) return;
      const lastStopY = stops[stops.length - 1].y;
      if (window.scrollY > lastStopY + 24) return;
      if (dir > 0 && window.scrollY >= lastStopY - 12) return;

      e.preventDefault();
      if (e.repeat && animating) return;
      step(dir);
    },
    { signal }
  );

  // Cancel running step animation if user clicks an index/project link that jumps to a stop
  document.addEventListener(
    'click',
    (e) => {
      const t = e.target as Element | null;
      if (t?.closest('[data-label], [data-name]')) stopAnim();
    },
    { capture: true, signal }
  );

  window.addEventListener('scroll', renderRail, { passive: true, signal });
  window.addEventListener(
    'resize',
    () => {
      forget();
      renderRail();
    },
    { signal }
  );
  renderRail();

  document.addEventListener(
    'astro:before-swap',
    () => {
      stopAnim();
      clearTimeout(gestureQuietTimer);
      rail.remove();
      gone.abort();
    },
    { once: true }
  );
}
