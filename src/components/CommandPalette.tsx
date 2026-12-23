import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { navigate } from 'astro:transitions/client';

export interface CmdItem {
  id: string;
  label: string;
  sublabel?: string;
  group: 'pages' | 'projects' | 'notes' | 'actions';
  href?: string;
  external?: boolean;
  action?: 'copy-email' | 'copy-curl' | 'set-theme' | 'cycle-theme' | 'toggle-blueprint' | 'cube-scramble' | 'cube-solve';
  themeValue?: 'latte' | 'frappe' | 'macchiato' | 'mocha';
  shortcut?: string[];
}

interface CommandPaletteProps {
  items: CmdItem[];
  email: string;
}

// Already shown in the hint row under the input, so only listed when searching.
const HINT_ROW_ACTIONS: CmdItem['action'][] = ['cycle-theme', 'toggle-blueprint', 'copy-curl'];

export default function CommandPalette({ items, email }: CommandPaletteProps) {
  const reducedMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const activeBtnRef = useRef<HTMLButtonElement>(null);
  const usingKeyboardRef = useRef(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2200);
  };

  const copyCurl = () => {
    const cmd = 'curl -L sujaltaneja.com';
    navigator.clipboard?.writeText(cmd).catch(() => {});
    showToast(`copied ${cmd}`);
  };

  const toggleBlueprint = () => {
    const on = document.documentElement.classList.toggle('blueprint-mode');
    showToast(on ? 'blueprint grid on · press x to exit' : 'blueprint grid off');
  };

  const cycleTheme = () => {
    const order = ['mocha', 'macchiato', 'frappe', 'latte'] as const;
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
    showToast(`catppuccin ${next}`);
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
        setOpen((v) => !v);
        return;
      }
      if (e.key === 'Escape') {
        resetChord();
        setOpen(false);
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey || isEditable(e.target)) return;
      if (document.querySelector('[role="dialog"]')) return;

      const key = e.key.toLowerCase();

      if (chordPrefix === 'g') {
        resetChord();
        const routes: Record<string, string> = {
          h: '/',
          w: '/work',
          p: '/projects',
          n: '/notes',
          a: '/about',
          l: '/library',
        };
        if (routes[key]) {
          e.preventDefault();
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
        cycleTheme();
        return;
      }

      if (key === 'c') {
        e.preventDefault();
        copyCurl();
        return;
      }

      if (key === 'x') {
        e.preventDefault();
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

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelected(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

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
      showToast(`switched to catppuccin ${item.themeValue}`);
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
                  className="w-full bg-transparent text-[19px] font-medium tracking-[-0.02em] outline-none placeholder:font-normal placeholder:opacity-45"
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
                    cycle flavor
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
                    blueprint grid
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
                </div>
              )}

              <div
                ref={listRef}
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
                    <div key={group} className="mb-5 last:mb-0">
                      <div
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
                              onMouseEnter={() => {
                                if (!usingKeyboardRef.current) setSelected(idx);
                              }}
                              onClick={() => runItem(item)}
                              className="relative flex w-full cursor-pointer items-baseline justify-between gap-4 py-1.5 text-left transition-colors"
                              style={{ color: active ? 'var(--ink)' : 'var(--sec)' }}
                            >
                              {active && (
                                <motion.span
                                  layoutId="cmdk-rail"
                                  aria-hidden="true"
                                  transition={
                                    reducedMotion
                                      ? { duration: 0 }
                                      : { type: 'spring', stiffness: 500, damping: 36 }
                                  }
                                  className="pointer-events-none absolute top-1 bottom-1 -left-[15px] w-[1.5px] rounded-full"
                                  style={{ backgroundColor: 'var(--accent)' }}
                                />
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

      <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
        <AnimatePresence>
          {toast && (
            <motion.div
              role="status"
              aria-live="polite"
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
