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
  previewType: 'tardi' | 'dendro' | 'xchat' | 'meow' | 'isthatcat' | 'tifo';
  accent: string;
  links: {
    live?: string;
    docs?: string;
    app?: string;
    github?: string;
    greasyfork?: string;
    download?: string;
    note?: string;
  };
}

const PREVIEW_IMAGES: Record<ProjectCardData['previewType'], string> = {
  tardi: '/previews/tardi.png',
  dendro: '/previews/dendro.png',
  xchat: '/previews/xchat.webp',
  meow: '/previews/meow.svg',
  isthatcat: '/previews/isthatcat-thumb.webp',
  tifo: '/previews/tifo.webp',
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
  const isExplorer = mode === 'explorer';
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null);
  const [cardSize, setCardSize] = useState({ w: 288, h: 180 });
  const [mounted, setMounted] = useState(false);

  const pointerRef = useRef<{ x: number; y: number } | null>(null);
  const isActiveRef = useRef(false);

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const springX = useSpring(rawX, { stiffness: 250, damping: 28, mass: 0.48 });
  const springY = useSpring(rawY, { stiffness: 250, damping: 28, mass: 0.48 });

  useEffect(() => {
    setMounted(true);
    projects.forEach((p) => {
      const im = new Image();
      im.src = PREVIEW_IMAGES[p.previewType];
    });
  }, []);

  const positionCard = (clientY: number, immediate = false, rowEl?: HTMLElement | null): boolean => {
    if (isExplorer || !rowEl || window.innerWidth < 1240 || document.querySelector('[role="dialog"]')) return false;
    const rect = rowEl.getBoundingClientRect();
    const viewportW = document.documentElement.clientWidth;
    // Only show floating preview when there is >= 200px of open right margin so it never overlaps text or links
    const availRight = viewportW - rect.right - 24;
    if (availRight < 200) return false;

    const cardW = Math.min(288, Math.floor(availRight));
    const cardH = Math.round((cardW * 10) / 16);
    setCardSize((prev) => (prev.w === cardW && prev.h === cardH ? prev : { w: cardW, h: cardH }));

    const x = rect.right + 12;
    const y = Math.max(72, Math.min(window.innerHeight - cardH - 16, clientY - cardH * 0.5));

    if (immediate) {
      rawX.jump(x);
      rawY.jump(y);
      springX.jump(x);
      springY.jump(y);
    } else {
      rawX.set(x);
      rawY.set(y);
    }
    return true;
  };

  // Track pointer globally so scroll-over-list works even before first row mouseenter
  useEffect(() => {
    if (isExplorer) return;
    const clearHover = () => {
      isActiveRef.current = false;
      setHoveredSlug(null);
    };

    const syncUnderPointer = () => {
      if (document.querySelector('[role="dialog"]')) {
        clearHover();
        return;
      }
      const pt = pointerRef.current;
      if (!pt) return;
      const els = document.elementsFromPoint(pt.x, pt.y);
      const row = els.find(
        (el) => el instanceof HTMLElement && el.dataset.hoverProjectSlug
      ) as HTMLElement | undefined;
      const nextSlug = row?.dataset.hoverProjectSlug ?? null;

      if (nextSlug) {
        const fits = positionCard(pt.y, !isActiveRef.current, row);
        isActiveRef.current = fits;
        setHoveredSlug(fits ? nextSlug : null);
      } else {
        clearHover();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      pointerRef.current = { x: e.clientX, y: e.clientY };
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') clearHover();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('scroll', syncUnderPointer, { passive: true });
    window.addEventListener('resize', syncUnderPointer, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('open-cmdk', clearHover);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', syncUnderPointer);
      window.removeEventListener('resize', syncUnderPointer);
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('open-cmdk', clearHover);
    };
  }, [isExplorer]);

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
                if (isExplorer || e.pointerType === 'touch') return;
                pointerRef.current = { x: e.clientX, y: e.clientY };
                const fits = positionCard(e.clientY, !isActiveRef.current, e.currentTarget);
                isActiveRef.current = fits;
                setHoveredSlug(fits ? p.slug : null);
              }}
              onPointerMove={(e) => {
                if (isExplorer || e.pointerType === 'touch') return;
                pointerRef.current = { x: e.clientX, y: e.clientY };
                const fits = positionCard(e.clientY, false, e.currentTarget);
                if (!fits && hoveredSlug) {
                  isActiveRef.current = false;
                  setHoveredSlug(null);
                }
              }}
              className={`group cursor-pointer transition-opacity duration-200 ${isExplorer ? 'py-7' : 'py-5'}`}
              style={{
                borderColor: isHovered ? 'var(--line-strong)' : 'var(--line)',
                opacity: isDimmed ? 0.42 : 1,
              }}
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start sm:gap-8">
                <div className="project-row-head flex min-w-0 flex-1 items-baseline gap-4">
                  <span className="project-index-num w-6 shrink-0 text-[13px] tabular-nums" style={{ color: 'var(--faint)' }}>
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
                      className={`mt-1.5 text-[14px] leading-relaxed ${isExplorer ? 'max-w-[54ch]' : 'max-w-[58ch]'}`}
                      style={{ color: 'var(--sec)' }}
                    >
                      {p.summary}
                    </p>

                    {!isExplorer && (
                      <div className="home-inline-link mt-3 text-[13px]">
                        {p.status === 'wip' ? (
                          <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--accent)' }}>
                            <span>building</span>
                            <span className="arrow-right-nudge">→</span>
                          </span>
                        ) : p.status === 'upcoming' ? (
                          <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--faint)' }}>
                            <span>up next</span>
                            <span className="arrow-right-nudge">→</span>
                          </span>
                        ) : ext ? (
                          <a
                            href={ext.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="u-link inline-flex items-center gap-1"
                            style={{ color: 'var(--faint)' }}
                          >
                            {ext.label} <span className="arrow-nudge">↗</span>
                          </a>
                        ) : (
                          <span style={{ color: 'var(--faint)' }}>{p.year}</span>
                        )}
                      </div>
                    )}

                    {isExplorer && (
                      <>
                        <div className="stack-list mt-3 text-[13px]" style={{ color: 'var(--faint)' }}>
                          {p.stack.map((tech) => (
                            <span key={tech}>{tech}</span>
                          ))}
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-4 text-[13px]">
                          {p.status === 'wip' ? (
                            <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--accent)' }}>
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
                              <span>building</span>
                              <span className="arrow-right-nudge">→</span>
                            </span>
                          ) : p.status === 'upcoming' ? (
                            <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--faint)' }}>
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
                              <span>up next</span>
                              <span className="arrow-right-nudge">→</span>
                            </span>
                          ) : (
                            links.map((l) => (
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
                            ))
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {isExplorer ? (
                  <div
                    className="order-first mb-1 block aspect-[16/10] w-full overflow-hidden rounded-xl border sm:order-last sm:mb-0 sm:w-44 sm:shrink-0"
                    style={{ borderColor: 'var(--line)', backgroundColor: 'var(--surface)' }}
                  >
                    <img
                      src={PREVIEW_IMAGES[p.previewType]}
                      alt={`${p.title} preview`}
                      className={`h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03] ${p.previewType === 'xchat' ? 'object-left-top' : 'object-top'}`}
                      loading="lazy"
                    />
                  </div>
                ) : (
                  <>
                    <div
                      className="home-inline-thumb order-first mb-1 aspect-[16/10] w-full overflow-hidden rounded-xl border sm:order-last sm:mb-0 sm:w-40 sm:shrink-0"
                      style={{ borderColor: 'var(--line)', backgroundColor: 'var(--surface)' }}
                    >
                      <img
                        src={PREVIEW_IMAGES[p.previewType]}
                        alt={`${p.title} preview`}
                        className={`h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03] ${p.previewType === 'xchat' ? 'object-left-top' : 'object-top'}`}
                        loading="lazy"
                      />
                    </div>
                    <div className="home-wide-link shrink-0 pt-0.5 text-[13px]">
                      {p.status === 'wip' ? (
                        <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--accent)' }}>
                          <span>building</span>
                          <span className="arrow-right-nudge">→</span>
                        </span>
                      ) : p.status === 'upcoming' ? (
                        <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--faint)' }}>
                          <span>up next</span>
                          <span className="arrow-right-nudge" style={{ color: isHovered ? 'var(--accent)' : 'var(--faint)' }}>→</span>
                        </span>
                      ) : ext ? (
                        <a
                          href={ext.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="u-link inline-flex items-center gap-1"
                          style={{ color: 'var(--faint)' }}
                        >
                          {ext.label} <span className="arrow-nudge">↗</span>
                        </a>
                      ) : (
                        <span style={{ color: 'var(--faint)' }}>{p.year}</span>
                      )}
                    </div>
                  </>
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
                  width: cardSize.w,
                  height: cardSize.h,
                  borderColor: 'var(--line-strong)',
                  backgroundColor: 'var(--surface)',
                }}
                className="pointer-events-none fixed top-0 left-0 z-30 overflow-hidden rounded-xl border shadow-2xl"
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
