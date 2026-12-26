import { navigate } from 'astro:transitions/client';
import DrawingPreview from './DrawingPreview';
import XChatSplit from './XChatSplit';
import { PROJECT_COLOR, statusLabel, type PreviewType } from '../scripts/project-look';

export interface ProjectCardData {
  slug: string;
  title: string;
  order: number;
  summary: string;
  plain?: string;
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

function Picture({ project: { title, previewType } }: { project: ProjectCardData }) {
  if (previewType === 'isthatcat') {
    return <DrawingPreview still="/previews/isthatcat-game.webp" clip="/previews/isthatcat-game.mp4" alt="the same drawing in a terminal and in a browser" />;
  }
  if (previewType === 'xchat') return <div className="absolute inset-0"><XChatSplit size="card" /></div>;
  // the headline of its own page, on that page's colour
  return <img src={`/previews/${previewType}-words.webp`} alt={`the headline of ${title}'s page`} style={{ width: '94%' }} loading="lazy" decoding="async" />;
}

export default function ProjectsShowcase({ projects, mode }: { projects: ProjectCardData[]; mode: 'home' | 'explorer' }) {
  const all = mode === 'explorer';

  return (
    <ul className={`project-rows ${all ? 'is-all' : ''}`}>
      {projects.map((p) => (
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
          className="group"
          style={{ '--project': PROJECT_COLOR[p.previewType] } as React.CSSProperties}
        >
          <div className="project-words">
            <a href={`/projects/${p.slug}`} className="big big-name">
              {p.title}
            </a>
            <p className="txt">{p.plain ?? p.summary}</p>
            <p className="project-facts">
              <span className="project-status">
                {all && p.status === 'wip' && <picture className="shrink-0"><source media="(prefers-reduced-motion: reduce)" srcSet="/emojis/kirby-vibing-still.webp" /><img src="/emojis/kirby-vibing.webp" alt="" aria-hidden="true" width={24} height={24} loading="lazy" decoding="async" className="h-6 w-6 select-none" /></picture>}
                {statusLabel(p)}
              </span>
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
              {/* the name above is the link for the keyboard and for screen readers */}
              <a href={`/projects/${p.slug}`} tabIndex={-1} aria-hidden="true" className="project-open">
                open <span className="arrow-right-nudge">→</span>
              </a>
            </p>
          </div>
          <div data-morph-image={p.slug} className="project-picture">
            <Picture project={p} />
          </div>
        </li>
      ))}
    </ul>
  );
}
