import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowUpRight, Box, Briefcase, Copy, FileText, Folder, Home, Moon, Search, Sparkles, User } from 'lucide-react';
import { navigate } from 'astro:transitions/client';

export interface CmdItem {
  id: string;
  label: string;
  sublabel?: string;
  group: 'pages' | 'projects' | 'notes' | 'actions';
  href?: string;
  external?: boolean;
  action?: 'copy-email' | 'copy-curl' | 'set-theme' | 'cycle-theme' | 'cube-scramble' | 'cube-solve';
  themeValue?: 'latte' | 'frappe' | 'macchiato' | 'mocha';
  shortcut?: string[];
}

interface CommandPaletteProps {
  items: CmdItem[];
  email: string;
}

export default function CommandPalette({ items, email }: CommandPaletteProps) {
  const reducedMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2000);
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
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener('keydown', onKey);
    document.addEventListener('open-cmdk', onOpen);
    return () => {
      resetChord();
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('open-cmdk', onOpen);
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
    if (!q) return items;
    return items.filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        (i.sublabel && i.sublabel.toLowerCase().includes(q)) ||
        i.group.toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    setSelected(0);
  }, [query]);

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
      const cmd = 'curl -L sujaltaneja.com';
      navigator.clipboard?.writeText(cmd).catch(() => {});
      showToast(`copied ${cmd}`);
      return;
    }
    if (item.action === 'cycle-theme') {
      cycleTheme();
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

  const onInputKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelected((s) => (filtered.length ? (s + 1) % filtered.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelected((s) => (filtered.length ? (s - 1 + filtered.length) % filtered.length : 0));
    } else if (e.key === 'Enter' && filtered[selected]) {
      e.preventDefault();
      runItem(filtered[selected]);
    }
  };

  const iconFor = (item: CmdItem) => {
    if (item.action === 'copy-email' || item.action === 'copy-curl') return <Copy size={14} />;
    if (item.action === 'set-theme' || item.action === 'cycle-theme') return <Moon size={14} />;
    if (item.action === 'cube-scramble' || item.action === 'cube-solve') return <Box size={14} />;
    if (item.group === 'projects' || item.href === '/projects') return <Folder size={14} />;
    if (item.group === 'notes' || item.href === '/notes') return <FileText size={14} />;
    if (item.href === '/work') return <Briefcase size={14} />;
    if (item.href === '/') return <Home size={14} />;
    if (item.href === '/about') return <User size={14} />;
    return <Sparkles size={14} />;
  };

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[14vh] backdrop-blur-sm"
            style={{ backgroundColor: 'rgba(8, 7, 14, 0.62)' }}
            onClick={() => setOpen(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Command palette"
              initial={reducedMotion ? false : { opacity: 0, scale: 0.97, y: -8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: -6 }}
              transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 480, damping: 34 }}
              className="w-full max-w-[540px] overflow-hidden rounded-xl border shadow-2xl"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--line-strong)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                className="flex items-center gap-3 border-b px-4 py-3"
                style={{ borderColor: 'var(--line)' }}
              >
                <Search size={15} style={{ color: 'var(--faint)' }} />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={onInputKeyDown}
                  placeholder="jump to a page, project, note, or action..."
                  className="w-full bg-transparent text-[14px] outline-none"
                  style={{ color: 'var(--ink)' }}
                />
                <span
                  className="font-mono-code rounded border px-1.5 py-0.5 text-[10.5px]"
                  style={{ borderColor: 'var(--line)', color: 'var(--faint)' }}
                >
                  esc
                </span>
              </div>

              <div className="relative">
                <div
                  className="max-h-[340px] overflow-y-auto p-2 pb-6"
                  style={{ scrollbarWidth: 'thin', scrollbarColor: 'var(--surface1) transparent' }}
                >
                  {filtered.length === 0 ? (
                    <p className="px-3 py-6 text-center text-[13px]" style={{ color: 'var(--faint)' }}>
                      no matches for &ldquo;{query}&rdquo;
                    </p>
                  ) : (
                    filtered.map((item, idx) => {
                      const active = idx === selected;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onMouseEnter={() => setSelected(idx)}
                          onClick={() => runItem(item)}
                          className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2.5 text-left transition-colors"
                          style={{
                            backgroundColor: active ? 'var(--surface-2)' : 'transparent',
                            color: active ? 'var(--ink)' : 'var(--sec)',
                          }}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span style={{ color: active ? 'var(--accent)' : 'var(--faint)' }}>
                              {iconFor(item)}
                            </span>
                            <div className="min-w-0">
                              <div className="truncate text-[14px] font-medium">{item.label}</div>
                              {item.sublabel && (
                                <div className="truncate text-[12px]" style={{ color: 'var(--faint)' }}>
                                  {item.sublabel}
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="ml-3 flex shrink-0 items-center gap-2">
                            {item.shortcut ? (
                              <span className="inline-flex items-center gap-1" aria-hidden="true">
                                {item.shortcut.map((k) => (
                                  <kbd key={k} className="cmd-kbd">{k}</kbd>
                                ))}
                              </span>
                            ) : (
                              <span className="text-[11.5px]" style={{ color: 'var(--faint)' }}>
                                {item.group}
                              </span>
                            )}
                            {item.external && <ArrowUpRight size={13} style={{ color: 'var(--faint)' }} />}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
                {filtered.length > 5 && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-8"
                    style={{
                      background: 'linear-gradient(to top, var(--surface) 15%, transparent)',
                    }}
                  />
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
