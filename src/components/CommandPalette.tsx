import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { navigate } from 'astro:transitions/client';
import { toggleBlueprint } from '../scripts/blueprint';

export interface CmdItem {
  id: string;
  label: string;
  sublabel?: string;
  group: 'pages' | 'projects' | 'notes' | 'actions';
  href?: string;
  external?: boolean;
  action?: 'copy-email' | 'copy-curl' | 'set-theme' | 'cycle-theme' | 'toggle-blueprint' | 'cube-scramble' | 'cube-solve' | 'switch-look';
  themeValue?: 'latte' | 'frappe' | 'macchiato' | 'mocha' | 'blue';
  shortcut?: string[];
}

interface CommandPaletteProps {
  items: CmdItem[];
  email: string;
}

// Already shown in the hint row under the input, so only listed when searching.
const HINT_ROW_ACTIONS: CmdItem['action'][] = ['cycle-theme', 'toggle-blueprint', 'copy-curl'];

type Shortcut = { label: string; keys: string; run: string };

// `run` is what Enter or a click does: a path, or one of the names in runShortcut
const SHORTCUTS: { group: string; rows: Shortcut[] }[] = [
  {
    group: 'go to',
    rows: [
      { label: 'home', keys: 'g h', run: '/' },
      { label: 'work', keys: 'g w', run: '/work' },
      { label: 'projects', keys: 'g p', run: '/projects' },
      { label: 'notes', keys: 'g n', run: '/notes' },
      { label: 'about', keys: 'g a', run: '/about' },
      { label: 'library', keys: 'g l', run: '/library' },
      { label: 'suzie radio', keys: 'g r', run: '/radio' },
      { label: 'all of it on one page', keys: 'g t', run: '/tldr' },
    ],
  },
  {
    group: 'actions',
    rows: [
      { label: 'search', keys: 'mod k', run: 'search' },
      { label: 'cycle theme', keys: 't', run: 'theme' },
      { label: 'blueprint', keys: 'x', run: 'blueprint' },
      { label: 'copy curl', keys: 'c', run: 'curl' },
    ],
  },
  {
    group: 'cube on home, click it first',
    rows: [
      { label: 'turn a face', keys: 'u d l r f b', run: 'cube' },
      { label: 'turn it the other way', keys: 'shift + face', run: 'cube' },
    ],
  },
];
const SHORTCUT_ROWS = SHORTCUTS.flatMap((g) => g.rows);

/** The line beside the picked row, sliding between rows */
function Rail({ id, still }: { id: string; still: boolean | null }) {
  return (
    <motion.span
      layoutId={id}
      aria-hidden="true"
      transition={still ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 36 }}
      className="pointer-events-none absolute top-1 bottom-1 -left-[15px] w-[1.5px] rounded-full"
      style={{ backgroundColor: 'var(--accent)' }}
    />
  );
}

export default function CommandPalette({ items, email }: CommandPaletteProps) {
  const reducedMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [help, setHelp] = useState(false);
  const [helpRow, setHelpRow] = useState(0);
  const helpRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  // the ones on a single key can be off, for speech input and stray fingers. ⌘K always works
  const [keysOn, setKeysOn] = useState(true);
  const keysRef = useRef(keysOn);
  keysRef.current = keysOn;
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const activeBtnRef = useRef<HTMLButtonElement>(null);
  const usingKeyboardRef = useRef(false);
  // the panel stays in the page while it fades out, so ask this instead of looking for it
  const openRef = useRef(open);
  openRef.current = open;

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2200);
  };

  const copyCurl = () => {
    const cmd = 'curl -L sujaltaneja.com';
    navigator.clipboard?.writeText(cmd).catch(() => {});
    showToast(`copied ${cmd}`);
  };

  const cycleTheme = () => {
    const order = ['blue', 'mocha', 'macchiato', 'frappe', 'latte'] as const;
    const curr = (document.documentElement.dataset.theme || 'mocha') as (typeof order)[number];
    const next = order[(order.indexOf(curr) + 1) % order.length];
    const paletteBtn = document.querySelector<HTMLElement>('[aria-label="Catppuccin theme and accent"]');
    const rect = paletteBtn?.getBoundingClientRect();
    const origin = rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : undefined;
    const setter = (
      window as unknown as {
        __setTheme?: (t: string, opts?: { transition?: boolean; origin?: { x: number; y: number } }) => void;
      }
    ).__setTheme;
    if (setter) {
      setter(next, { transition: true, origin });
    } else {
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem('theme', next); } catch {}
      document.dispatchEvent(new CustomEvent('themechange'));
    }
    showToast(next === 'blue' ? next : `catppuccin ${next}`);
  };

  useEffect(() => {
    try { setKeysOn(localStorage.getItem('shortcuts') !== 'off'); } catch {}
  }, []);
  const toggleKeys = () => {
    const on = !keysOn;
    setKeysOn(on);
    try {
      if (on) localStorage.removeItem('shortcuts');
      else localStorage.setItem('shortcuts', 'off');
    } catch {}
  };

  useEffect(() => {
    let chordPrefix: string | null = null;
    let chordTimer: ReturnType<typeof setTimeout> | null = null;

    const resetChord = () => {
      chordPrefix = null;
      if (chordTimer) {
        clearTimeout(chordTimer);
        chordTimer = null;
      }
    };

    const isEditable = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        resetChord();
        if (document.querySelector('dialog[open]')) return; // an enlarged picture covers everything
        setHelp(false);
        setOpen((v) => !v);
        return;
      }
      if (e.key === 'Escape') {
        resetChord();
        setOpen(false);
        setHelp(false);
        return;
      }

      // the first of the path, as a field in a shadow root (the chat in the note) hides behind its host
      if (e.metaKey || e.ctrlKey || e.altKey || isEditable(e.composedPath()[0]) || !keysRef.current) return;
      // the shortcuts still work while their list is open
      if (openRef.current || document.querySelector('[role="dialog"]:not([data-panel]), dialog[open]')) return;

      const key = e.key.toLowerCase();

      if (key === '?') {
        e.preventDefault();
        resetChord();
        setHelp((v) => !v);
        return;
      }

      if (chordPrefix === 'g') {
        resetChord();
        const routes: Record<string, string> = {
          h: '/',
          w: '/work',
          p: '/projects',
          n: '/notes',
          a: '/about',
          l: '/library',
          r: '/radio',
          t: '/tldr',
        };
        if (routes[key]) {
          e.preventDefault();
          setHelp(false);
          navigate(routes[key]);
        }
        return;
      }

      if (key === 'g') {
        chordPrefix = 'g';
        chordTimer = setTimeout(resetChord, 800);
        return;
      }

      if (key === 't') {
        e.preventDefault();
        setHelp(false);
        cycleTheme();
        return;
      }

      if (key === 'c') {
        e.preventDefault();
        setHelp(false);
        copyCurl();
        return;
      }

      if (key === 'x') {
        e.preventDefault();
        setHelp(false);
        toggleBlueprint();
      }
    };
    const onOpen = () => setOpen(true);
    const onSiteToast = (ev: Event) => {
      const msg = (ev as CustomEvent<string>).detail;
      if (typeof msg === 'string' && msg) showToast(msg);
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('open-cmdk', onOpen);
    document.addEventListener('site-toast', onSiteToast);
    return () => {
      resetChord();
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('open-cmdk', onOpen);
      document.removeEventListener('site-toast', onSiteToast);
    };
  }, []);

  // While either panel is open: Tab stays inside, the page behind doesn't scroll, and closing gives the focus back
  const modal = open || help;
  useEffect(() => {
    if (!modal) return;
    let before = document.activeElement as HTMLElement | null;
    // the field in the note's chat demo sits in a shadow root of its own
    while (before?.shadowRoot?.activeElement) before = before.shadowRoot.activeElement as HTMLElement;
    const root = document.documentElement;
    root.style.overflow = 'hidden';
    root.style.scrollbarGutter = 'stable';

    const onTab = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const panel = openRef.current ? inputRef.current?.closest('[role="dialog"]') : helpRef.current;
      if (!panel) return;
      e.preventDefault();
      const stops = [...panel.querySelectorAll<HTMLElement>('input, button')];
      const at = stops.indexOf(document.activeElement as HTMLElement);
      const next = at < 0 ? (e.shiftKey ? stops.length - 1 : 0) : (at + (e.shiftKey ? -1 : 1) + stops.length) % stops.length;
      stops[next]?.focus();
    };
    window.addEventListener('keydown', onTab);

    return () => {
      window.removeEventListener('keydown', onTab);
      root.style.removeProperty('overflow');
      root.style.removeProperty('scrollbar-gutter');
      const now = document.activeElement as HTMLElement | null;
      // a shortcut may have moved it on purpose, like the one that focuses the cube
      if (now && now !== document.body && !now.closest('[role="dialog"]')) return;
      now?.blur();
      if (before?.isConnected && before !== document.body) before.focus({ preventScroll: true });
    };
  }, [modal]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelected(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    if (!help) return;
    setHelpRow(0);
    helpRef.current?.focus();
  }, [help]);

  useEffect(() => {
    if (!help) return;
    const onHelpKey = (e: KeyboardEvent) => {
      const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
      if (step) {
        e.preventDefault();
        usingKeyboardRef.current = true;
        const next = (helpRow + step + SHORTCUT_ROWS.length) % SHORTCUT_ROWS.length;
        setHelpRow(next);
        helpRef.current?.querySelectorAll('[data-row]')[next]?.scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter' && document.activeElement === helpRef.current) {
        e.preventDefault();
        runShortcut(SHORTCUT_ROWS[helpRow]);
      }
    };
    window.addEventListener('keydown', onHelpKey);
    return () => window.removeEventListener('keydown', onHelpKey);
  }, [help, helpRow]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.filter((i) => !i.action || !HINT_ROW_ACTIONS.includes(i.action));
    return items.filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        (i.sublabel && i.sublabel.toLowerCase().includes(q)) ||
        i.group.toLowerCase().includes(q)
    );
  }, [items, query]);

  const grouped = useMemo(() => {
    const order: CmdItem['group'][] = ['pages', 'projects', 'notes', 'actions'];
    const map = new Map<CmdItem['group'], CmdItem[]>();
    for (const item of filtered) {
      const list = map.get(item.group) || [];
      list.push(item);
      map.set(item.group, list);
    }
    return order
      .filter((g) => map.has(g))
      .map((g) => ({ group: g, items: map.get(g)! }));
  }, [filtered]);

  const ordered = useMemo(() => grouped.flatMap((g) => g.items), [grouped]);

  useEffect(() => {
    setSelected(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const el = activeBtnRef.current;
    const container = listRef.current;
    if (!el || !container) return;
    const elRect = el.getBoundingClientRect();
    const cRect = container.getBoundingClientRect();
    if (elRect.top < cRect.top + 16) {
      container.scrollTop -= cRect.top + 28 - elRect.top;
    } else if (elRect.bottom > cRect.bottom - 44) {
      container.scrollTop += elRect.bottom - (cRect.bottom - 48);
    }
  }, [selected, open]);

  useEffect(() => {
    if (!open) return;
    const onDialogKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        usingKeyboardRef.current = true;
        setSelected((s) => (ordered.length ? (s + 1) % ordered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        usingKeyboardRef.current = true;
        setSelected((s) => (ordered.length ? (s - 1 + ordered.length) % ordered.length : 0));
      } else if (e.key === 'Enter') {
        const activeTag = document.activeElement?.tagName;
        if (activeTag === 'BUTTON' && document.activeElement !== activeBtnRef.current) return;
        if (ordered[selected]) {
          e.preventDefault();
          runItem(ordered[selected]);
        }
      }
    };
    window.addEventListener('keydown', onDialogKey);
    return () => window.removeEventListener('keydown', onDialogKey);
  }, [open, ordered, selected]);

  const runShortcut = ({ run }: Shortcut) => {
    setHelp(false);
    if (run === 'search') setOpen(true);
    else if (run === 'theme') cycleTheme();
    else if (run === 'blueprint') toggleBlueprint();
    else if (run === 'curl') copyCurl();
    else if (run === 'cube') {
      // focused, so its keys work right away
      const focusCube = () => {
        window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
        document.querySelector<HTMLElement>('[data-cube-root] canvas')?.focus({ preventScroll: true });
      };
      if (window.location.pathname === '/') focusCube();
      else {
        document.addEventListener('astro:page-load', () => setTimeout(focusCube, 450), { once: true });
        navigate('/');
      }
    } else navigate(run);
  };

  const runItem = (item: CmdItem) => {
    setOpen(false);
    if (item.action === 'cube-scramble' || item.action === 'cube-solve') {
      const evt = item.action;
      const fire = () => document.dispatchEvent(new CustomEvent(evt));
      if (window.location.pathname !== '/') {
        navigate('/');
        setTimeout(fire, 450);
      } else {
        window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
        fire();
      }
      showToast(evt === 'cube-scramble' ? 'scrambling cube...' : 'solving cube...');
      return;
    }
    if (item.action === 'copy-email') {
      navigator.clipboard?.writeText(email).catch(() => {});
      showToast(`copied ${email}`);
      return;
    }
    if (item.action === 'switch-look') {
      (window as unknown as { __switchLook?: () => void }).__switchLook?.();
      return;
    }
    if (item.action === 'copy-curl') {
      copyCurl();
      return;
    }
    if (item.action === 'cycle-theme') {
      cycleTheme();
      return;
    }
    if (item.action === 'toggle-blueprint') {
      toggleBlueprint();
      return;
    }
    if (item.action === 'set-theme' && item.themeValue) {
      const paletteBtn = document.querySelector<HTMLElement>('[aria-label="Catppuccin theme and accent"]');
      const rect = paletteBtn?.getBoundingClientRect();
      const origin = rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : undefined;
      const setter = (
        window as unknown as {
          __setTheme?: (t: string, opts?: { transition?: boolean; origin?: { x: number; y: number } }) => void;
        }
      ).__setTheme;
      if (setter) {
        setter(item.themeValue, { transition: true, origin });
      } else {
        document.documentElement.dataset.theme = item.themeValue;
        try { localStorage.setItem('theme', item.themeValue); } catch {}
        document.dispatchEvent(new CustomEvent('themechange'));
      }
      showToast(`switched to ${item.themeValue === 'blue' ? '' : 'catppuccin '}${item.themeValue}`);
      return;
    }
    if (item.href) {
      if (item.external) {
        window.open(item.href, '_blank', 'noopener,noreferrer');
      } else {
        navigate(item.href);
      }
    }
  };

  let flatIdx = -1;

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            data-cmdk
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="fixed inset-0 z-50 flex items-start justify-center px-6 pt-[15vh]"
            style={{ backgroundColor: 'var(--bg)' }}
            onClick={() => setOpen(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Command palette"
              data-panel
              initial={reducedMotion ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={reducedMotion ? { duration: 0 } : { duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="w-full max-w-[520px]"
              onClick={(e) => e.stopPropagation()}
            >
              <div
                className="flex items-baseline gap-4 border-b pb-3.5"
                style={{ borderColor: 'var(--line-strong)' }}
              >
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="where to?"
                  aria-label="search pages, projects, notes and actions"
                  role="combobox"
                  aria-expanded="true"
                  aria-controls="cmdk-list"
                  aria-autocomplete="list"
                  aria-activedescendant={ordered[selected] && `cmdk-${ordered[selected].id}`}
                  className="w-full bg-transparent text-[19px] font-medium tracking-[-0.02em] outline-none placeholder:font-normal placeholder:text-[var(--sec)] placeholder:opacity-100"
                  style={{ color: 'var(--ink)' }}
                />
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="shrink-0 cursor-pointer border-0 bg-transparent p-0 text-[12px] transition-colors hover:text-[var(--ink)]"
                  style={{ color: 'var(--faint)' }}
                >
                  esc
                </button>
              </div>

              <p role="status" className="sr-only">
                {query && (ordered.length === 1 ? '1 result' : `${ordered.length} results`)}
              </p>

              {!query && (
                <div
                  className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-[12px]"
                  style={{ color: 'var(--faint)' }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      cycleTheme();
                    }}
                    className="cursor-pointer border-0 bg-transparent p-0 transition-colors hover:text-[var(--ink)]"
                  >
                    <span className="font-mono-code mr-1.5 text-[11px]" style={{ color: 'var(--accent)' }}>t</span>
                    cycle theme
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      toggleBlueprint();
                    }}
                    className="cursor-pointer border-0 bg-transparent p-0 transition-colors hover:text-[var(--ink)]"
                  >
                    <span className="font-mono-code mr-1.5 text-[11px]" style={{ color: 'var(--accent)' }}>x</span>
                    blueprint
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      copyCurl();
                    }}
                    className="cursor-pointer border-0 bg-transparent p-0 transition-colors hover:text-[var(--ink)]"
                  >
                    <span className="font-mono-code mr-1.5 text-[11px]" style={{ color: 'var(--accent)' }}>c</span>
                    copy curl
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      setHelp(true);
                    }}
                    className="cursor-pointer border-0 bg-transparent p-0 transition-colors hover:text-[var(--ink)]"
                  >
                    <span className="font-mono-code mr-1.5 text-[11px]" style={{ color: 'var(--accent)' }}>?</span>
                    shortcuts
                  </button>
                </div>
              )}

              <div
                ref={listRef}
                id="cmdk-list"
                role="listbox"
                aria-label="results"
                onMouseMove={() => {
                  usingKeyboardRef.current = false;
                }}
                className="cmdk-scroll relative mt-5 max-h-[56vh] overflow-y-auto pb-10"
                style={{
                  maskImage: 'linear-gradient(to bottom, black 92%, transparent 100%)',
                  WebkitMaskImage: 'linear-gradient(to bottom, black 92%, transparent 100%)',
                }}
              >
                {ordered.length === 0 ? (
                  <p className="py-8 text-[14px]" style={{ color: 'var(--faint)' }}>
                    nothing matches &ldquo;{query}&rdquo;
                  </p>
                ) : (
                  grouped.map(({ group, items: groupItems }) => (
                    <div key={group} role="group" aria-label={group} className="mb-5 last:mb-0">
                      <div
                        aria-hidden="true"
                        className="mb-1.5 text-[11.5px]"
                        style={{ color: 'var(--faint)' }}
                      >
                        {group}
                      </div>
                      <div
                        className="relative border-l pl-3.5"
                        style={{ borderColor: 'var(--line)' }}
                      >
                        {groupItems.map((item) => {
                          flatIdx += 1;
                          const idx = flatIdx;
                          const active = idx === selected;
                          return (
                            <button
                              key={item.id}
                              ref={active ? activeBtnRef : undefined}
                              type="button"
                              id={`cmdk-${item.id}`}
                              role="option"
                              aria-selected={active}
                              onMouseEnter={() => {
                                if (!usingKeyboardRef.current) setSelected(idx);
                              }}
                              onClick={() => runItem(item)}
                              className="relative flex w-full cursor-pointer items-baseline justify-between gap-4 py-1.5 text-left transition-colors"
                              style={{ color: active ? 'var(--ink)' : 'var(--sec)' }}
                            >
                              {active && (
                                <Rail id="cmdk-rail" still={reducedMotion} />
                              )}
                              <span
                                className="truncate text-[14.5px]"
                                style={{ fontWeight: active ? 500 : 400 }}
                              >
                                {item.label}
                              </span>
                              <span className="flex shrink-0 items-center gap-2 text-[12px]">
                                {item.shortcut && (
                                  <span
                                    className="font-mono-code text-[11px] tracking-wider"
                                    style={{ color: active ? 'var(--accent)' : 'var(--faint)' }}
                                    aria-hidden="true"
                                  >
                                    {item.shortcut.join(' ')}
                                  </span>
                                )}
                                {item.external && (
                                  <span
                                    style={{ color: active ? 'var(--accent)' : 'var(--faint)' }}
                                    aria-hidden="true"
                                  >
                                    ↗
                                  </span>
                                )}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {help && (
          <motion.div
            data-cmdk
            initial={reducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto px-6 pt-[15vh] pb-10"
            style={{ backgroundColor: 'var(--bg)' }}
            onClick={() => setHelp(false)}
          >
            <motion.div
              ref={helpRef}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-label="Shortcuts"
              data-shortcuts
              data-panel
              initial={reducedMotion ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={reducedMotion ? { duration: 0 } : { duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="w-full max-w-[520px] outline-none"
              onClick={(e) => e.stopPropagation()}
            >
              <div
                className="flex items-baseline justify-between gap-4 border-b pb-3.5"
                style={{ borderColor: 'var(--line-strong)' }}
              >
                <h2 className="text-[19px] font-medium tracking-[-0.02em]" style={{ color: 'var(--ink)' }}>
                  shortcuts
                </h2>
                <button
                  type="button"
                  onClick={() => setHelp(false)}
                  className="shrink-0 cursor-pointer border-0 bg-transparent p-0 text-[12px] transition-colors hover:text-[var(--ink)]"
                  style={{ color: 'var(--faint)' }}
                >
                  esc
                </button>
              </div>
              <div
                className="mt-6"
                onMouseMove={() => {
                  usingKeyboardRef.current = false;
                }}
              >
                {SHORTCUTS.map(({ group, rows }) => (
                  <div key={group} className="mb-5 last:mb-0">
                    <div className="mb-1.5 text-[11.5px]" style={{ color: 'var(--faint)' }}>
                      {group}
                    </div>
                    <div className="border-l pl-3.5" style={{ borderColor: 'var(--line)' }}>
                      {rows.map((row) => {
                        const idx = SHORTCUT_ROWS.indexOf(row);
                        const active = idx === helpRow;
                        return (
                          <button
                            key={row.label}
                            type="button"
                            data-row
                            onMouseEnter={() => {
                              if (!usingKeyboardRef.current) setHelpRow(idx);
                            }}
                            onFocus={() => setHelpRow(idx)}
                            onClick={() => runShortcut(row)}
                            className="relative flex w-full cursor-pointer items-baseline justify-between gap-4 py-1.5 text-left transition-colors"
                            style={{ color: active ? 'var(--ink)' : 'var(--sec)' }}
                          >
                            {active && <Rail id="shortcuts-rail" still={reducedMotion} />}
                            <span className="text-[14.5px]" style={{ fontWeight: active ? 500 : 400 }}>
                              {row.label}
                            </span>
                            <span
                              className="font-mono-code shrink-0 text-[11px] tracking-wider"
                              style={{ color: active ? 'var(--accent)' : 'var(--faint)' }}
                            >
                              {row.keys.replace('mod', document.documentElement.hasAttribute('data-mac') ? '⌘' : 'ctrl')}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  aria-pressed={keysOn}
                  onClick={toggleKeys}
                  className="mt-6 flex w-full cursor-pointer items-baseline justify-between gap-4 border-t pt-3.5 text-left text-[14.5px] transition-colors hover:text-[var(--ink)]"
                  style={{ borderColor: 'var(--line)', color: 'var(--sec)' }}
                >
                  <span>shortcuts on single keys</span>
                  <span className="text-[13px]" style={{ color: 'var(--accent)' }}>{keysOn ? 'on' : 'off'}</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* always in the page, or the first message would not be read out */}
      <div role="status" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, y: 10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.97 }}
              transition={reducedMotion ? { duration: 0 } : { duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="rounded-full px-4 py-2 text-[13px] font-medium backdrop-blur-md"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--surface) 78%, transparent)',
                color: 'var(--ink)',
                boxShadow:
                  '0 8px 28px -6px color-mix(in srgb, var(--accent) 28%, transparent), 0 4px 14px -4px rgba(0, 0, 0, 0.25)',
              }}
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
