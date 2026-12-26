import { navigate } from 'astro:transitions/client';
import DrawingPreview from './DrawingPreview';
import { PROJECT_COLOR, type PreviewType } from '../scripts/project-look';

export interface ProjectCardData {
  slug: string;
  title: string;
  order: number;
  summary: string;
  category: 'systems' | 'ai' | 'product' | 'oss';
  status: 'shipped' | 'wip' | 'upcoming';
  year: string;
  stack: string[];
  previewType: PreviewType;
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

// The headline of each project's own page, on that page's colour
const HEADLINES: Partial<Record<PreviewType, { src: string; paper: string; width: string }>> = {
  tardi: { src: '/previews/tardi-words.webp', paper: '#0c0b0a', width: '94%' },
  dendro: { src: '/previews/dendro-words.webp', paper: '#f1f5f7', width: '90%' },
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

function Status({ project: { status, year }, faces }: { project: ProjectCardData; faces: boolean }) {
  return (
    <span className="project-status" style={{ color: status === 'wip' ? 'var(--accent)' : 'var(--ink)' }}>
      {faces && status === 'wip' && <img src="/emojis/kirby-vibing.webp" alt="" aria-hidden="true" width={24} height={24} loading="lazy" decoding="async" className="h-6 w-6 select-none" />}
      {faces && status === 'upcoming' && (
        <span className="inline-flex h-6 w-6 items-center justify-center overflow-visible">
          <img
            src="/emojis/kirby-sleep.gif"
            alt=""
            aria-hidden="true"
            width={38}
            height={38}
            loading="lazy"
            decoding="async"
            className="shrink-0 select-none"
            style={{ width: 38, height: 38, maxWidth: 'none', transform: 'translate(5px, -9px)' }} // he sits in the gif's bottom left corner, under his z's
          />
        </span>
      )}
      {status === 'wip' ? 'building' : status === 'upcoming' ? 'up next' : year}
      <span className="arrow-right-nudge">→</span>
    </span>
  );
}

export default function ProjectsShowcase({ projects, mode }: { projects: ProjectCardData[]; mode: 'home' | 'explorer' }) {
  const all = mode === 'explorer';

  return (
    <ul className={`project-rows ${all ? 'is-all' : ''}`}>
      {projects.map((p) => {
        const headline = HEADLINES[p.previewType];
        return (
          <li
            key={p.slug}
            onClick={(e) => {
              // someone selecting text isn't asking to open it
              if (!window.getSelection()?.isCollapsed) return;
              // links inside the row handle themselves
              if (!(e.target as HTMLElement).closest('a')) navigate(`/projects/${p.slug}`);
            }}
            className="group"
            style={{ '--project': PROJECT_COLOR[p.previewType] } as React.CSSProperties}
          >
            <div className="project-words">
              <a href={`/projects/${p.slug}`} className="big big-name">
                {p.title}
              </a>
              <p className="txt">{p.summary}</p>
              <p className="project-facts">
                <Status project={p} faces={all} />
                {all ? (
                  <span className="project-stack">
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
                  </span>
                ) : (
                  <span>{p.stack.slice(0, 3).join(', ')}</span>
                )}
              </p>
            </div>
            <div data-morph-image={p.slug} className={`project-picture ${p.previewType === 'dendro' ? 'on-paper' : ''}`} style={{ background: headline?.paper ?? '#000' }}>
              {headline ? (
                <img src={headline.src} alt={`the headline of ${p.title}'s page`} style={{ width: headline.width }} loading="lazy" decoding="async" />
              ) : (
                <DrawingPreview still="/previews/isthatcat-game.webp" clip="/previews/isthatcat-game.mp4" alt="the same drawing in a terminal and in a browser" />
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
