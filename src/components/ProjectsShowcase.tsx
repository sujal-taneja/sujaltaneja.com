import { navigate } from 'astro:transitions/client';
import DrawingPreview from './DrawingPreview';
import XChatSplit from './XChatSplit';

export interface ProjectCardData {
  slug: string;
  title: string;
  order: number;
  summary: string;
  category: 'systems' | 'ai' | 'product' | 'oss';
  status: 'shipped' | 'wip' | 'upcoming';
  year: string;
  stack: string[];
  previewType: 'tardi' | 'dendro' | 'xchat' | 'meow' | 'isthatcat';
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

// Only what is finished has a picture. What isn't gets one when there is something real to show
const PREVIEW_IMAGES: Partial<Record<ProjectCardData['previewType'], string>> = {
  xchat: '/previews/xchat.webp',
  meow: '/previews/meow.svg',
  isthatcat: '/previews/isthatcat-small.webp',
};

// ids in public/logos.svg (from simple-icons), drawn in the text's own grey
const LOGOS: Record<string, string> = {
  TypeScript: 'typescript',
  React: 'react',
  Fastify: 'fastify',
  Drizzle: 'drizzle',
  Postgres: 'postgresql',
  Python: 'python',
  OpenTelemetry: 'opentelemetry',
  JavaScript: 'javascript',
  'Node.js': 'nodedotjs',
  'Kitty graphics protocol': 'kitty',
};

function primaryLink(p: ProjectCardData): { label: string; href: string } | null {
  const raw = p.links.live || p.links.docs || p.links.app || p.links.github || p.links.greasyfork;
  if (!raw) return null;
  try {
    const u = new URL(raw);
    const host = u.hostname.replace(/^www\./, '');
    return { label: host === 'github.com' ? 'github' : host, href: raw };
  } catch {
    return { label: 'github', href: raw };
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
  /** the number the list starts with */
  from?: number;
}

export default function ProjectsShowcase({ projects, mode, from = 1 }: ProjectsShowcaseProps) {
  const isExplorer = mode === 'explorer';

  return (
    <ul className={`divide-y ${isExplorer ? '' : 'home-projects'}`} style={{ borderColor: 'var(--line)' }}>
      {projects.map((p, idx) => {
        const ext = primaryLink(p);
        const links = allLinks(p);
        const num = String(idx + from).padStart(2, '0');

        return (
          <li
            key={p.slug}
            onClick={(e) => {
              // someone selecting text isn't asking to open it
              if (!window.getSelection()?.isCollapsed) return;
              // links inside the row handle themselves
              if ((e.target as HTMLElement).closest('a')) return;
              if (e.ctrlKey || e.metaKey || e.shiftKey) window.open(`/projects/${p.slug}`);
              else navigate(`/projects/${p.slug}`);
            }}
            onAuxClick={(e) => {
              if (e.button === 1 && !(e.target as HTMLElement).closest('a')) window.open(`/projects/${p.slug}`);
            }}
            className={`group cursor-pointer ${isExplorer ? 'py-7' : 'py-5'}`}
            style={{ borderColor: 'var(--line)' }}
          >
            {/* on phones the picture floats, so the text goes on under it */}
            <div className="flow-root sm:flex sm:items-start sm:justify-between sm:gap-8">
              {PREVIEW_IMAGES[p.previewType] && (
                <div
                  data-morph-image={p.slug}
                  className={`float-right mt-1 mb-2 ml-4 aspect-[16/10] w-[144px] overflow-hidden rounded-[10px] border sm:order-last sm:float-none sm:m-0 sm:shrink-0 sm:rounded-xl ${isExplorer ? 'sm:w-64' : 'sm:w-52'}`}
                  style={{ borderColor: 'var(--line)', backgroundColor: 'var(--surface)' }}
                >
                  {p.previewType === 'xchat' ? (
                    <XChatSplit size="thumb" />
                  ) : p.previewType === 'isthatcat' ? (
                    <DrawingPreview still={PREVIEW_IMAGES.isthatcat!} clip="/previews/isthatcat-draw.mp4" alt={`${p.title} preview`} />
                  ) : (
                    <img
                      src={PREVIEW_IMAGES[p.previewType]}
                      alt={`${p.title} preview`}
                      className="h-full w-full object-cover object-top transition-transform duration-200 group-hover:scale-[1.03]"
                      loading="lazy"
                    />
                  )}
                </div>
              )}

              <div className="project-row-head min-w-0 flex-1 items-baseline gap-4 sm:flex">
                <span className="project-index-num hidden w-6 shrink-0 sm:block text-[13px] tabular-nums" style={{ color: 'var(--faint)' }}>
                  {num}
                </span>

                <div className="min-w-0 flex-1">
                  <a
                    href={`/projects/${p.slug}`}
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
                    <div className="mt-3 text-[13px]">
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
                          className="u-link tap inline-flex items-center gap-1"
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
                          <span key={tech}>
                            {LOGOS[tech] && (
                              <svg className="stack-logo" aria-hidden="true">
                                <use href={`/logos.svg#${LOGOS[tech]}`} />
                              </svg>
                            )}
                            {tech}
                          </span>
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
                                style={{ width: 34, height: 34, maxWidth: 'none', transform: 'translate(4.5px, -8px)' }} // he sits in the gif's bottom left corner, under his z's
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
                              className="u-link tap inline-flex items-center gap-1"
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
            </div>
          </li>
        );
      })}
    </ul>
  );
}
