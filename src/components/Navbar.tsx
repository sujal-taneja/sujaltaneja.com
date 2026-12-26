import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { DraftingCompass, Palette } from 'lucide-react';
import { toggleBlueprint, watchBlueprint } from '../scripts/blueprint';

export interface NavItem {
  label: string;
  href: string;
}

interface NavbarProps {
  items: NavItem[];
  initialPath: string;
}

const FLAVORS = [
  { id: 'blue', label: 'blue', base: '#2247bd' },
  { id: 'mocha', label: 'mocha', base: '#1e1e2e' },
  { id: 'macchiato', label: 'macchiato', base: '#24273a' },
  { id: 'frappe', label: 'frappé', base: '#303446' },
  { id: 'latte', label: 'latte', base: '#eff1f5' },
] as const;

const ACCENTS = [
  { id: 'rosewater', label: 'rosewater', cssVar: 'var(--rosewater)' },
  { id: 'flamingo', label: 'flamingo', cssVar: 'var(--flamingo)' },
  { id: 'pink', label: 'pink', cssVar: 'var(--pink)' },
  { id: 'mauve', label: 'mauve', cssVar: 'var(--mauve)' },
  { id: 'red', label: 'red', cssVar: 'var(--red)' },
  { id: 'maroon', label: 'maroon', cssVar: 'var(--maroon)' },
  { id: 'peach', label: 'peach', cssVar: 'var(--peach)' },
  { id: 'yellow', label: 'yellow', cssVar: 'var(--yellow)' },
  { id: 'green', label: 'green', cssVar: 'var(--green)' },
  { id: 'teal', label: 'teal', cssVar: 'var(--teal)' },
  { id: 'sky', label: 'sky', cssVar: 'var(--sky)' },
  { id: 'sapphire', label: 'sapphire', cssVar: 'var(--sapphire)' },
  { id: 'blue', label: 'blue', cssVar: 'var(--blue)' },
  { id: 'lavender', label: 'lavender', cssVar: 'var(--lavender)' },
  { id: 'gray', label: 'gray', cssVar: 'var(--subtext0)' },
] as const;

type Flavor = (typeof FLAVORS)[number]['id'];
type Accent = (typeof ACCENTS)[number]['id'];

export default function Navbar({ items, initialPath }: NavbarProps) {
  const reducedMotion = useReducedMotion();
  const [path, setPath] = useState(initialPath);
  const [theme, setTheme] = useState<Flavor>('mocha');
  const [accent, setAccent] = useState<Accent>('mauve');
  const [hoveredAccent, setHoveredAccent] = useState<string | null>(null);
  const [hoveredFlavor, setHoveredFlavor] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [petting, setPetting] = useState(false);
  const [blueprint, setBlueprint] = useState(false);
  const petCountRef = useRef<number | null>(null);
  const petMineRef = useRef<number>(0);
  const petQueueRef = useRef(0);
  const petFlushRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pickerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => watchBlueprint(setBlueprint), []);
  // on the blue theme it only adds the measuring, on the others it also hides their colours
  const covered = blueprint && theme !== 'blue';

  useEffect(() => {
    const syncScroll = () => setScrolled(window.scrollY > 8);
    syncScroll();
    window.addEventListener('scroll', syncScroll, { passive: true });
    document.addEventListener('astro:page-load', syncScroll);
    return () => {
      window.removeEventListener('scroll', syncScroll);
      document.removeEventListener('astro:page-load', syncScroll);
    };
  }, []);

  useEffect(() => {
    const syncPath = () => {
      const p = window.location.pathname.replace(/\/$/, '') || '/';
      setPath(p);
      setPickerOpen(false);
    };
    const syncTheme = () => {
      const raw = document.documentElement.dataset.theme as Flavor | undefined;
      setTheme(FLAVORS.some((f) => f.id === raw) ? (raw as Flavor) : 'mocha');
    };
    const syncAccent = () => {
      const raw = document.documentElement.dataset.accent as Accent | undefined;
      setAccent(ACCENTS.some((a) => a.id === raw) ? (raw as Accent) : 'mauve');
    };

    syncPath();
    syncTheme();
    syncAccent();

    document.addEventListener('astro:after-swap', syncPath);
    document.addEventListener('astro:page-load', syncPath);
    document.addEventListener('themechange', syncTheme);
    document.addEventListener('accentchange', syncAccent);

    return () => {
      document.removeEventListener('astro:after-swap', syncPath);
      document.removeEventListener('astro:page-load', syncPath);
      document.removeEventListener('themechange', syncTheme);
      document.removeEventListener('accentchange', syncAccent);
    };
  }, []);

  useEffect(() => {
    if (!pickerOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setPickerOpen(false);
      if (pickerRef.current?.contains(document.activeElement)) triggerRef.current?.focus();
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [pickerOpen]);

  const selectFlavor = (flavor: Flavor) => {
    const rect = triggerRef.current?.getBoundingClientRect();
    const origin = rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : undefined;
    const setter = (
      window as unknown as {
        __setTheme?: (t: string, opts?: { transition?: boolean; origin?: { x: number; y: number } }) => void;
      }
    ).__setTheme;
    if (setter) {
      setter(flavor, { transition: true, origin });
    } else {
      document.documentElement.dataset.theme = flavor;
      try { localStorage.setItem('theme', flavor); } catch {}
      document.dispatchEvent(new CustomEvent('themechange'));
    }
  };

  const selectAccent = (next: Accent) => {
    const setter = (window as unknown as { __setAccent?: (a: string) => void }).__setAccent;
    if (setter) {
      setter(next);
    } else {
      document.documentElement.dataset.accent = next;
      try { localStorage.setItem('accent-override', next); } catch {}
      document.dispatchEvent(new CustomEvent('accentchange'));
    }
  };

  const openCmdK = () => {
    setPickerOpen(false);
    document.dispatchEvent(new CustomEvent('open-cmdk'));
  };

  useEffect(() => {
    try {
      petCountRef.current = Number(localStorage.getItem('pet-the-cat-total') || '0') || 0;
      petMineRef.current = Math.min(16, Number(localStorage.getItem('pet-the-cat-mine') || '0') || 0);
    } catch {}
    fetch('/api/reactions?slug=pet-the-cat')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { count?: number } | null) => {
        if (d && typeof d.count === 'number') {
          petCountRef.current = d.count + petQueueRef.current;
          try { localStorage.setItem('pet-the-cat-total', String(petCountRef.current)); } catch {}
        }
      })
      .catch(() => {});
  }, []);

  const handlePetCat = () => {
    setPetting(true);
    setTimeout(() => setPetting(false), 180);

    const MAX_PETS = 16;
    const emitCount = (n: number) => {
      const msg = n > 1 ? `purr~ <3 (${n.toLocaleString()})` : 'purr~ <3';
      document.dispatchEvent(new CustomEvent('site-toast', { detail: msg }));
    };

    const flush = async () => {
      const delta = petQueueRef.current;
      if (delta <= 0) return;
      petQueueRef.current = 0;
      try {
        const res = await fetch('/api/reactions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ slug: 'pet-the-cat', delta }),
        });
        if (res.ok) {
          const data = (await res.json()) as { count?: number };
          if (typeof data.count === 'number') {
            const authoritative = data.count + petQueueRef.current;
            petCountRef.current = authoritative;
            try { localStorage.setItem('pet-the-cat-total', String(authoritative)); } catch {}
          }
        }
      } catch {}
    };

    if (petMineRef.current >= MAX_PETS) {
      emitCount(petCountRef.current ?? 0);
      return;
    }

    petMineRef.current += 1;
    const next = (petCountRef.current ?? 0) + 1;
    petCountRef.current = next;
    petQueueRef.current += 1;
    try {
      localStorage.setItem('pet-the-cat-mine', String(petMineRef.current));
      localStorage.setItem('pet-the-cat-total', String(next));
    } catch {}
    emitCount(next);

    if (petFlushRef.current) clearTimeout(petFlushRef.current);
    petFlushRef.current = setTimeout(flush, 400);
  };

  return (
    <header
      className={`sticky top-0 z-40 border-b transition-[border-color,background-color] duration-200 ${scrolled ? 'backdrop-blur-md' : ''}`}
      style={{
        borderColor: scrolled ? 'var(--line)' : 'transparent',
        backgroundColor: scrolled ? 'color-mix(in srgb, var(--bg) 92%, transparent)' : 'transparent',
      }}
    >
      <div className="wrap flex h-15 items-center justify-between">
        <a
          href="/"
          onClick={(e) => {
            if (path === '/') {
              e.preventDefault();
              handlePetCat();
              if (window.scrollY > 40) {
                window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
              }
            }
          }}
          aria-label={path === '/' ? 'Pet the cat' : 'Sujal Taneja — Home'}
          className="flex h-8 shrink-0 items-center transition-opacity hover:opacity-90"
          style={{ color: 'var(--ink)' }}
        >
          <motion.img
            src="/avatar.webp"
            alt="Sujal Taneja"
            width={38}
            height={38}
            animate={
              petting && !reducedMotion
                ? { scaleX: 1.14, scaleY: 0.86 }
                : { scaleX: 1, scaleY: 1 }
            }
            transition={{ type: 'spring', stiffness: 520, damping: 22 }}
            className="h-[34px] w-[34px] origin-bottom rounded-lg border object-cover sm:h-[38px] sm:w-[38px] sm:rounded-[10px]"
            style={{ borderColor: 'var(--line-strong)' }}
          />
          {/* home says it big already, and the radio is a page of its own */}
          {path !== '/' && path !== '/radio' && <span className="ml-3.5 hidden text-[17px] font-semibold md:inline">sujal taneja</span>}
        </a>

        <div className="flex items-center gap-2.5 max-[359px]:gap-1.5 sm:gap-7">
          <nav aria-label="Main" className="flex items-center gap-2.5 max-[359px]:gap-2 sm:gap-7">
            {items.map((item) => {
              const isActive = path === item.href || path.startsWith(item.href + '/');
              return (
                <a
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  className="inline-flex items-center py-2.5 text-[13.5px] font-semibold transition-colors hover:text-[var(--ink)] max-[359px]:text-[12.5px] sm:py-1 sm:text-[17px]"
                  style={{ color: isActive ? 'var(--ink)' : 'var(--sec)' }}
                >
                  <span className="nav-link-inner relative inline-block">
                    {item.label}
                    {isActive && (
                      <motion.span
                        layoutId="nav-active-line"
                        aria-hidden="true"
                        transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] rounded-full"
                        style={{ backgroundColor: 'var(--accent)' }}
                      />
                    )}
                  </span>
                </a>
              );
            })}
          </nav>

          <span className="h-4 w-px" style={{ backgroundColor: 'var(--line-strong)' }} aria-hidden="true" />

          {/* Borderless ghost controls matching nav links */}
          <div className="flex items-center gap-2 sm:gap-3.5">
            <div
              className="relative"
              ref={pickerRef}
              onBlur={(e) => {
                if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setPickerOpen(false);
              }}
            >
              <button
                ref={triggerRef}
                type="button"
                onClick={() => setPickerOpen((v) => !v)}
                aria-expanded={pickerOpen}
                aria-haspopup="dialog"
                aria-label="Catppuccin theme and accent"
                title={covered ? 'blueprint' : `${theme === 'blue' ? '' : 'catppuccin '}${theme} · ${accent}`}
                className="-m-1.5 flex cursor-pointer items-center gap-1.5 p-2.5 transition-colors hover:text-[var(--ink)] sm:m-0 sm:p-1"
                style={{ color: pickerOpen ? 'var(--ink)' : 'var(--faint)' }}
              >
                <Palette size={17} style={{ color: 'var(--accent)' }} />
              </button>

              <AnimatePresence>
                {pickerOpen && (
                  <motion.div
                    role="dialog"
                    aria-label="Catppuccin theme picker"
                    initial={reducedMotion ? false : { opacity: 0, y: -6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.96 }}
                    transition={reducedMotion ? { duration: 0 } : { duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute right-0 mt-3 overflow-hidden rounded-2xl p-3"
                    style={{
                      width: '324px',
                      maxWidth: 'calc(100vw - 2rem)',
                      backgroundColor: 'color-mix(in srgb, var(--surface) 92%, transparent)',
                      backdropFilter: 'blur(24px)',
                      WebkitBackdropFilter: 'blur(24px)',
                      boxShadow:
                        '0 20px 56px -12px rgba(0, 0, 0, 0.62), 0 0 0 1px color-mix(in srgb, var(--ink) 8%, transparent)',
                    }}
                  >
                    {/* theme pill bar with animated sliding indicator */}
                    <div
                      className="rounded-xl p-1"
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(5, auto)',
                        gap: '2px',
                        backgroundColor: 'color-mix(in srgb, var(--bg) 75%, transparent)',
                      }}
                    >
                      {FLAVORS.map((f) => {
                        const active = !covered && theme === f.id;
                        const isHov = hoveredFlavor === f.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => selectFlavor(f.id)}
                            onMouseEnter={() => setHoveredFlavor(f.id)}
                            onMouseLeave={() => setHoveredFlavor(null)}
                            className="relative cursor-pointer rounded-lg py-1.5 text-center text-[11.5px] font-medium whitespace-nowrap transition-all duration-150 active:scale-95"
                            style={{
                              color: active || isHov ? 'var(--ink)' : 'var(--faint)',
                              backgroundColor: !active && isHov ? 'color-mix(in srgb, var(--surface-2) 50%, transparent)' : 'transparent',
                            }}
                          >
                            {active && (
                              <motion.span
                                layoutId="flavor-seg"
                                transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                                className="absolute inset-0 rounded-lg border"
                                style={{
                                  backgroundColor: 'var(--surface-2)',
                                  borderColor: 'var(--line-strong)',
                                }}
                              />
                            )}
                            <span className="relative z-10">{f.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Single-row Catppuccin circular accent dots */}
                    <div className="mt-3.5 flex items-center justify-between px-1">
                      <span className="text-[11px]" style={{ color: 'var(--faint)' }}>
                        accent
                      </span>
                      <span
                        className="text-[11.5px] transition-colors duration-150"
                        style={{ color: hoveredAccent ? 'var(--ink)' : 'var(--sec)' }}
                      >
                        {hoveredAccent ?? (covered ? 'blueprint' : accent)}
                      </span>
                    </div>

                    <div
                      className="mt-1.5"
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(15, minmax(0, 1fr))',
                      }}
                    >
                      {ACCENTS.map((a) => {
                        const active = !covered && accent === a.id;
                        const isHov = hoveredAccent === a.label;
                        return (
                          <button
                            key={a.id}
                            type="button"
                            title={a.label}
                            aria-label={`Accent ${a.label}`}
                            aria-pressed={active}
                            onClick={() => selectAccent(a.id)}
                            onMouseEnter={() => setHoveredAccent(a.label)}
                            onMouseLeave={() => setHoveredAccent(null)}
                            className="flex cursor-pointer items-center justify-center active:scale-90"
                            style={{
                              width: '100%',
                              height: '28px',
                              position: 'relative',
                              zIndex: isHov ? 3 : active ? 2 : 1,
                            }}
                          >
                            <span
                              className="block rounded-full transition-all duration-150"
                              style={{
                                width: '14px',
                                height: '14px',
                                backgroundColor: a.cssVar,
                                transform: isHov ? 'scale(1.28) translateY(-1px)' : active ? 'scale(1.12)' : 'scale(1)',
                                boxShadow: active
                                  ? '0 0 0 1.5px var(--surface), 0 0 0 3px var(--ink)'
                                  : isHov
                                    ? `0 0 8px ${a.cssVar}`
                                    : 'none',
                              }}
                            />
                          </button>
                        );
                      })}
                    </div>

                    <div
                      className="mt-2.5 flex items-center justify-between border-t px-1 pt-2 text-[11px]"
                      style={{ borderColor: 'var(--line)', color: 'var(--faint)' }}
                    >
                      <span>this is the new look</span>
                      <button
                        type="button"
                        data-look-switch
                        className="u-link cursor-pointer transition-colors hover:text-[var(--ink)]"
                        style={{ color: 'var(--sec)' }}
                      >
                        back to the old one →
                      </button>
                    </div>
                    <div
                      className="mt-1.5 flex items-center justify-between px-1 text-[11px]"
                      style={{ borderColor: 'var(--line)', color: 'var(--faint)' }}
                    >
                      <span>like the cursor?</span>
                      <a
                        href="https://github.com/sujal-taneja/meow-cursors"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="u-link transition-colors hover:text-[var(--ink)]"
                        style={{ color: 'var(--sec)' }}
                      >
                        meow-cursors ↗
                      </a>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={toggleBlueprint}
              aria-pressed={blueprint}
              aria-label="Blueprint mode"
              title="blueprint (x)"
              className="-m-1.5 flex cursor-pointer items-center p-2.5 transition-colors hover:text-[var(--ink)] sm:m-0 sm:p-1"
              style={{ color: blueprint ? 'var(--accent)' : 'var(--faint)' }}
            >
              <DraftingCompass size={18} />
            </button>

            <button
              type="button"
              onClick={openCmdK}
              aria-label="Open command palette"
              title="Command palette (⌘ or Ctrl, and K)"
              className="u-link font-mono-code hidden cursor-pointer text-[13.5px] whitespace-nowrap sm:inline-block"
              style={{ color: 'var(--faint)' }}
            >
              ⌘K
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
