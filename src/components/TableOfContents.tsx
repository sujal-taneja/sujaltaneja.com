import { useEffect, useRef, useState } from 'react';
import NoteReaction from './NoteReaction';

export interface TocHeading {
  depth: number;
  slug: string;
  text: string;
}

interface TableOfContentsProps {
  headings: TocHeading[];
  variant: 'desktop' | 'mobile';
  note?: string; // its hearts go under the index
}

export default function TableOfContents({ headings, variant, note }: TableOfContentsProps) {
  const [activeSlug, setActiveSlug] = useState(''); // none while still in the introduction
  const [open, setOpen] = useState(false);
  const mobileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!headings.length) return;

    let rafId = 0;

    const updateActive = () => {
      rafId = 0;
      const scrollBottom = window.innerHeight + window.scrollY;
      const docHeight = document.documentElement.scrollHeight;

      if (docHeight - scrollBottom <= 40) {
        setActiveSlug(headings[headings.length - 1].slug);
        return;
      }

      // a bit below where a jump puts the heading: under the menu bar on narrow screens, higher up beside the index
      const threshold = window.innerWidth < 1180 ? 180 : 140;
      let current = '';

      for (const h of headings) {
        const el = document.getElementById(h.slug);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= threshold) {
          current = h.slug;
        } else {
          break;
        }
      }

      setActiveSlug(current);
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateActive);
      }
    };

    updateActive();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [headings]);

  useEffect(() => {
    if (variant !== 'mobile' || !open) return;

    // at the top of a small screen there is hardly any room under the bar, so it moves up
    const bar = mobileRef.current;
    const list = bar?.querySelector('nav');
    if (bar && list) {
      const missing = list.getBoundingClientRect().bottom + 12 - window.innerHeight;
      const room = bar.getBoundingClientRect().top - 61;
      if (missing > 0 && room > 0) window.scrollBy({ top: Math.min(missing, room) });
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (bar?.contains(document.activeElement)) bar.querySelector('button')?.focus();
      setOpen(false);
    };
    const onPointerDown = (e: PointerEvent) => {
      if (mobileRef.current && !mobileRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [variant, open]);

  if (!headings.length) return null;

  const handleJump = (e: React.MouseEvent<HTMLAnchorElement>, slug: string) => {
    const el = document.getElementById(slug);
    if (!el) return;
    e.preventDefault();
    setOpen(false);
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
    // its state is Astro's, without it the back button changes only the address
    window.history.replaceState(window.history.state, '', `#${slug}`);
    setActiveSlug(slug);
    // the keyboard goes on from there
    el.tabIndex = -1;
    el.focus({ preventScroll: true });
  };

  if (variant === 'desktop') {
    return (
      <aside className="toc-desktop" aria-label="Table of contents">
        <nav className="toc-desktop-sticky">
          <div
            className="mb-3 text-[15px] font-semibold"
            style={{ color: 'var(--faint)' }}
          >
            on this page
          </div>
          <ul
            className="space-y-2 border-l-2"
            style={{ borderColor: 'var(--line-strong)' }}
          >
            {headings.map((h) => {
              const isActive = h.slug === activeSlug;
              const isSub = h.depth >= 3;
              return (
                <li key={h.slug}>
                  <a
                    href={`#${h.slug}`}
                    onClick={(e) => handleJump(e, h.slug)}
                    className="-ml-0.5 block border-l-2 py-0.5 text-[14.5px] leading-[1.4] transition-colors duration-150"
                    style={{
                      paddingLeft: isSub ? '1.35rem' : '0.85rem',
                      borderColor: isActive ? 'var(--accent)' : 'transparent',
                      color: isActive ? 'var(--accent)' : 'var(--faint)',
                      fontWeight: isActive ? 500 : 400,
                    }}
                  >
                    {h.text}
                  </a>
                </li>
              );
            })}
          </ul>
          {note && (
            <div className="mt-7">
              <NoteReaction slug={note} place="side" />
            </div>
          )}
        </nav>
      </aside>
    );
  }

  const activeHeading = headings.find((h) => h.slug === activeSlug);

  return (
    <div
      ref={mobileRef}
      className="toc-mobile"
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex min-h-[50px] w-full cursor-pointer items-center justify-between gap-3 border-b py-3 text-left text-[15px] transition-colors"
        style={{
          borderColor: open ? 'var(--line-strong)' : 'var(--line)',
          color: 'var(--sec)',
        }}
      >
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="shrink-0 text-[14px]" style={{ color: 'var(--faint)' }}>
            on this page
          </span>
          {activeHeading && (
            <>
              <span style={{ color: 'var(--line-strong)' }} aria-hidden="true">·</span>
              <span className="truncate font-medium" style={{ color: 'var(--ink)' }}>
                {activeHeading.text}
              </span>
            </>
          )}
        </span>
        <span
          className="shrink-0 text-[11px] transition-transform duration-150"
          style={{
            color: 'var(--faint)',
            transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
          }}
        >
          ▾
        </span>
      </button>

      {open && (
        <nav
          aria-label="Table of contents"
          className="toc-list max-h-[55vh] overflow-y-auto border-b py-3"
          style={{ borderColor: 'var(--line)' }}
        >
          <ul
            className="space-y-1 border-l"
            style={{ borderColor: 'var(--line-strong)' }}
          >
            {headings.map((h) => {
              const isActive = h.slug === activeSlug;
              const isSub = h.depth >= 3;
              return (
                <li key={h.slug}>
                  <a
                    href={`#${h.slug}`}
                    onClick={(e) => handleJump(e, h.slug)}
                    className="-ml-px block border-l-2 py-1.5 text-[15px] leading-snug transition-colors duration-150 hover:text-[var(--ink)]"
                    style={{
                      paddingLeft: isSub ? '1.5rem' : '0.9rem',
                      borderColor: isActive ? 'var(--accent)' : 'transparent',
                      color: isActive ? 'var(--accent)' : 'var(--faint)',
                      fontWeight: isActive ? 500 : 400,
                    }}
                  >
                    {h.text}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </div>
  );
}
