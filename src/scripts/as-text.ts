import type { CollectionEntry } from 'astro:content';
import site from '../content/site.json';

const bare = (url: string) => url.replace(/^https:\/\/(www\.)?/, '');

/** The one page as plain text, for a form or a mail that takes nothing else */
export function asText(projects: CollectionEntry<'projects'>[]) {
  const school = site.education;
  const parts = [
    [
      site.displayName,
      `${school.degree}, ${school.school}, graduating in ${school.graduating}, ${school.grade}`,
      'Looking for new-grad software roles.',
      [site.email, ...[site.url, site.github, site.linkedin].map(bare)].join(' | '),
    ],
    ...site.experience.map((job) => [
      'EXPERIENCE',
      `${job.company}, ${job.team}: ${job.role} (${job.period})`,
      job.summary,
      ...job.highlights.map((line) => `- ${line}`),
      `Launch post: ${job.linkHref}`,
    ]),
    [
      'PROJECTS',
      ...projects.map(({ id, data }) => {
        const state = { shipped: '', wip: ' (building it now)', upcoming: ' (up next)' }[data.status];
        return `- ${data.title}${state}: ${data.summary} ${data.stack.join(', ')}. ${bare(data.links.github ?? `${site.url}/projects/${id}`)}`;
      }),
    ],
    ['OPEN SOURCE', ...site.contributions.map((c) => `- ${c.repo} (${c.state}): ${c.words} ${bare(c.href)}`)],
  ];
  return parts.map((lines) => lines.join('\n')).join('\n\n');
}
