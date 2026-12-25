// Built from the same content as the pages, so it can't go out of date.
import { getCollection } from 'astro:content';
import site from '../content/site.json';

const STATUS = { shipped: '', wip: ' (in progress)', upcoming: ' (planned)' };
const url = (path) => new URL(path, site.url).href;

export async function GET() {
  const projects = (await getCollection('projects')).sort((a, b) => a.data.order - b.data.order);
  const notes = (await getCollection('notes'))
    .filter((n) => !n.data.draft)
    .sort((a, b) => b.data.date.localeCompare(a.data.date));

  const text = `# ${site.displayName}

> ${site.subheadline}

${site.about.intro}

## Experience

${site.experience
  .map((job) =>
    [
      `### ${job.company}, ${job.role}, ${job.team} (${job.period})`,
      '',
      `${job.summary} [Launch post](${job.linkHref})`,
      '',
      ...job.highlights.map((h) => `- ${h}`),
    ].join('\n')
  )
  .join('\n\n')}

## Projects

${projects
  .map(({ id, data }) => `- [${data.title}](${url(`/projects/${id}`)})${STATUS[data.status]}: ${data.summary} Built with ${data.stack.join(', ')}.`)
  .join('\n')}

## Notes

${notes.map(({ id, data }) => `- [${data.title}](${url(`/notes/${id}`)}): ${data.summary}`).join('\n')}

## Pages

- [work](${url('/work')}): experience in detail
- [projects](${url('/projects')}): everything above, with links to code
- [notes](${url('/notes')}): write-ups, also as [RSS](${url('/rss.xml')})
- [about](${url('/about')}): background and what I'm doing now
- [library](${url('/library')}): manhwa recommendations
- [suzie radio](${url('/radio')}): the songs I play most, month by month

## Contact

- Email: ${site.email}
- GitHub: ${site.github}
- LinkedIn: ${site.linkedin}
`;

  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
