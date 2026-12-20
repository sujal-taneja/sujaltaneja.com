import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useMotionValue, useSpring } from 'motion/react';
import { navigate } from 'astro:transitions/client';

export interface ProjectCardData {
  slug: string;
  title: string;
  order: number;
  summary: string;
  category: 'systems' | 'ai' | 'product' | 'oss';
  status: 'shipped' | 'wip' | 'upcoming';
  year: string;
  stack: string[];
  previewType: 'tardi' | 'dendro' | 'xchat';
  accent: string;
  links: {
    live?: string;
    docs?: string;
    app?: string;
    github?: string;
    greasyfork?: string;
    note?: string;
  };
}

const PREVIEW_IMAGES: Record<ProjectCardData['previewType'], string> = {
  tardi: '/previews/tardi.png',
  dendro: '/previews/dendro.png',
  xchat: '/previews/xchat.webp',
};

function primaryLink(p: ProjectCardData): { label: string; href: string } | null {
  const raw = p.links.live || p.links.docs || p.links.app || p.links.github || p.links.greasyfork;
  if (!raw) return null;
  try {
    const u = new URL(raw);
    return { label: u.hostname.replace(/^www\./, ''), href: raw };
  } catch {
    return { label: 'github.com', href: raw };
  }
}

function allLinks(p: ProjectCardData): Array<{ label: string; href: string; internal: boolean }> {
  return Object.entries(p.links)
    .filter(([, href]) => Boolean(href))
    .map(([key, href]) => {
      const url = href as string;
      const internal = key === 'note' || url.startsWith('/');
      return {
        label: key === 'note' ? 'write-up' : key,
        href: url,
        internal,
      };
    });
}

interface ProjectsShowcaseProps {
  projects: ProjectCardData[];
  mode: 'home' | 'explorer';
}

export default function ProjectsShowcase({ projects, mode }: ProjectsShowcaseProps) {
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  const pointerRef = useRef<{ x: number; y: number } | null>(null);
  const isActiveRef = useRef(false);

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const springX = useSpring(rawX, { stiffness: 250, damping: 28, mass: 0.48 });
  const springY = useSpring(rawY, { stiffness: 250, damping: 28, mass: 0.48 });

  useEffect(() => {
    setMounted(true);
    Object.values(PREVIEW_IMAGES).forEach((src) => {
      const im = new Image();
      im.src = src;
    });
  }, []);

  const positionCard = (clientX: number, clientY: number, immediate = false, rowEl?: HTMLElement | null) => {
    const cardW = 304;
    const cardH = 190;
    const pad = 20;
    const gapX = 28;

    let x: number;
    if (rowEl) {
      const rect = rowEl.getBoundingClientRect();
      // Park cleanly in the right margin on wide monitors so nothing in the row is ever covered
      if (rect.right + 16 + cardW <= window.innerWidth - 12) {
        x = rect.right + 16;
      } else {
        const summaryRect = rowEl.querySelector('p')?.getBoundingClientRect();
        const safeRightOfText = summaryRect ? summaryRect.right + 16 : rect.left + 536;
        x = Math.min(window.innerWidth - cardW - pad, Math.max(safeRightOfText, clientX + gapX));
      }
    } else {
      const fitsRight = clientX + gapX + cardW <= window.innerWidth - pad;
      x = fitsRight ? clientX + gapX : Math.max(pad, window.innerWidth - cardW - pad);
    }

    const y = Math.max(72, Math.min(window.innerHeight - cardH - pad, clientY - cardH * 0.5));

    if (immediate) {
      rawX.jump(x);
      rawY.jump(y);
      springX.jump(x);
      springY.jump(y);
    } else {
      rawX.set(x);
      rawY.set(y);
    }
  };

  // Track pointer globally so scroll-over-list works even before first row mouseenter
  useEffect(() => {
    const syncUnderPointer = () => {
      if (window.innerWidth < 640) {
        isActiveRef.current = false;
        setHoveredSlug(null);
        return;
      }
      const pt = pointerRef.current;
      if (!pt) return;
      const els = document.elementsFromPoint(pt.x, pt.y);
      const row = els.find(
        (el) => el instanceof HTMLElement && el.dataset.hoverProjectSlug
      ) as HTMLElement | undefined;
      const nextSlug = row?.dataset.hoverProjectSlug ?? null;

      if (nextSlug && !isActiveRef.current) {
        positionCard(pt.x, pt.y, true, row);
      }
      isActiveRef.current = Boolean(nextSlug);
      setHoveredSlug(nextSlug);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      pointerRef.current = { x: e.clientX, y: e.clientY };
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('scroll', syncUnderPointer, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', syncUnderPointer);
    };
  }, []);

  const isExplorer = mode === 'explorer';

  return (
    <div className="relative">
      <ul
        className="divide-y"
        style={{ borderColor: 'var(--line)' }}
        onMouseLeave={() => {
          isActiveRef.current = false;
          setHoveredSlug(null);
        }}
      >
        {projects.map((p, idx) => {
          const ext = primaryLink(p);
          const links = allLinks(p);
          const num = String(idx + 1).padStart(2, '0');
          const isHovered = hoveredSlug === p.slug;
          const isDimmed = hoveredSlug !== null && !isHovered;

          return (
            <li
              key={p.slug}
              data-hover-project-slug={p.slug}
              onClick={() => navigate(`/projects/${p.slug}`)}
              onPointerEnter={(e) => {
                if (e.pointerType === 'touch' || window.innerWidth < 640) return;
                pointerRef.current = { x: e.clientX, y: e.clientY };
                positionCard(e.clientX, e.clientY, !isActiveRef.current, e.currentTarget);
                isActiveRef.current = true;
                setHoveredSlug(p.slug);
              }}
              onPointerMove={(e) => {
                if (e.pointerType === 'touch' || window.innerWidth < 640) return;
                pointerRef.current = { x: e.clientX, y: e.clientY };
                positionCard(e.clientX, e.clientY, false, e.currentTarget);
              }}
              className={`group cursor-pointer transition-opacity duration-200 ${isExplorer ? 'py-7' : 'py-5'}`}
              style={{
                borderColor: isHovered ? 'var(--line-strong)' : 'var(--line)',
                opacity: isDimmed ? 0.42 : 1,
              }}
            >
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-baseline sm:gap-6">
                {isExplorer && (
                  <div
                    className="mb-3 block aspect-[16/10] w-full overflow-hidden rounded-xl border sm:hidden"
                    style={{ borderColor: 'var(--line)', backgroundColor: 'var(--surface)' }}
                  >
                    <img
                      src={PREVIEW_IMAGES[p.previewType]}
                      alt={`${p.title} preview`}
                      className="h-full w-full object-cover object-top"
                      loading="lazy"
                    />
                  </div>
                )}
                <div className="project-row-head flex min-w-0 items-baseline gap-4">
                  <span className="project-index-num font-mono-code w-6 shrink-0 text-[12px]" style={{ color: 'var(--faint)' }}>
                    {num}
                  </span>

                  <div className="min-w-0 flex-1">
                    <a
                      href={`/projects/${p.slug}`}
                      onClick={(e) => e.stopPropagation()}
                      className="u-link u-title text-[17px] font-semibold tracking-tight"
                      style={{ color: 'var(--ink)' }}
                    >
                      {p.title}
                    </a>

                    <p
                      className={`mt-1.5 text-[14px] leading-relaxed ${isExplorer ? 'max-w-[56ch]' : 'max-w-[58ch]'}`}
                      style={{ color: 'var(--sec)' }}
                    >
                      {p.summary}
                    </p>

                    {isExplorer && (
                      <div className="stack-list font-mono-code mt-3 text-[12px]" style={{ color: 'var(--faint)' }}>
                        {p.stack.map((tech) => (
                          <span key={tech}>{tech}</span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {p.status === 'wip' ? (
                  <span
                    className="font-mono-code inline-flex shrink-0 items-center gap-1.5 pl-10 text-[12px] sm:pl-0"
                    style={{ color: 'var(--accent)' }}
                  >
                    {isExplorer && (
                      <img
                        src="/emojis/kirby-vibing.webp"
                        alt=""
                        aria-hidden="true"
                        width={20}
                        height={20}
                        loading="lazy"
                        decoding="async"
                        className="inline-block h-5 w-5 shrink-0 select-none"
                      />
                    )}
                    <span>building</span>
                    <span className="arrow-right-nudge">→</span>
                  </span>
                ) : p.status === 'upcoming' ? (
                  <span
                    className="font-mono-code inline-flex shrink-0 items-center gap-1.5 pl-10 text-[12px] sm:pl-0"
                    style={{ color: 'var(--faint)' }}
                  >
                    {isExplorer && (
                      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center overflow-visible">
                        <img
                          src="/emojis/kirby-sleep.gif"
                          alt=""
                          aria-hidden="true"
                          width={34}
                          height={34}
                          loading="lazy"
                          decoding="async"
                          className="shrink-0 select-none"
                          style={{ width: 34, height: 34, maxWidth: 'none', transform: 'translateY(-3px)' }}
                        />
                      </span>
                    )}
                    <span>up next</span>
                    <span className="arrow-right-nudge" style={{ color: isHovered ? 'var(--accent)' : 'var(--faint)' }}>→</span>
                  </span>
                ) : isExplorer ? (
                  <div
                    className="font-mono-code flex shrink-0 flex-wrap items-center gap-4 pl-10 text-[12px] sm:pl-0"
                    onPointerEnter={(e) => {
                      e.stopPropagation();
                      isActiveRef.current = false;
                      setHoveredSlug(null);
                    }}
                  >
                    {links.map((l) => (
                      <a
                        key={l.label}
                        href={l.href}
                        target={l.internal ? undefined : '_blank'}
                        rel={l.internal ? undefined : 'noopener noreferrer'}
                        onClick={(e) => e.stopPropagation()}
                        className="u-link inline-flex items-center gap-1"
                        style={{ color: 'var(--faint)' }}
                      >
                        {l.label} <span className="arrow-nudge">{l.internal ? '→' : '↗'}</span>
                      </a>
                    ))}
                  </div>
                ) : ext ? (
                  <a
                    href={ext.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    onPointerEnter={(e) => {
                      e.stopPropagation();
                      isActiveRef.current = false;
                      setHoveredSlug(null);
                    }}
                    className="u-link font-mono-code inline-flex shrink-0 items-center gap-1 pl-10 text-[12px] sm:pl-0"
                    style={{ color: 'var(--faint)' }}
                  >
                    {ext.label} <span className="arrow-nudge">↗</span>
                  </a>
                ) : (
                  <span className="font-mono-code shrink-0 text-[12px]" style={{ color: 'var(--faint)' }}>
                    {p.year}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {/* Floating hover preview (desktop pointers) */}
      {mounted &&
        createPortal(
          <AnimatePresence>
            {hoveredSlug && (
              <motion.div
                key="floating-preview-stage"
                initial={{
                  opacity: 0,
                  scale: 0.9,
                  clipPath: 'inset(14% 0% 14% 0% round 12px)',
                }}
                animate={{
                  opacity: 1,
                  scale: 1,
                  clipPath: 'inset(0% 0% 0% 0% round 12px)',
                }}
                exit={{
                  opacity: 0,
                  scale: 0.92,
                  clipPath: 'inset(12% 0% 12% 0% round 12px)',
                }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  x: springX,
                  y: springY,
                  borderColor: 'var(--line-strong)',
                  backgroundColor: 'var(--surface)',
                }}
                className="pointer-events-none fixed top-0 left-0 z-50 h-[190px] w-[304px] overflow-hidden rounded-xl border shadow-2xl"
              >
                {projects.map((p) => {
                  const active = p.slug === hoveredSlug;
                  return (
                    <motion.img
                      key={p.slug}
                      src={PREVIEW_IMAGES[p.previewType]}
                      alt=""
                      aria-hidden="true"
                      initial={false}
                      animate={{
                        opacity: active ? 1 : 0,
                        scale: active ? 1 : 1.05,
                      }}
                      transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute inset-0 h-full w-full object-cover object-top"
                    />
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
}
