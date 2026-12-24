import rss from '@astrojs/rss';
import { getCollection } from 'astro:content';
import site from '../content/site.json';

export async function GET(context) {
  const notes = (await getCollection('notes'))
    .filter((n) => !n.data.draft)
    .sort((a, b) => b.data.date.localeCompare(a.data.date));

  return rss({
    title: `${site.name}: notes`,
    description: 'Write-ups on systems, browser internals, and shipping software.',
    site: context.site,
    trailingSlash: false,
    items: notes.map((note) => ({
      title: note.data.title,
      description: note.data.summary,
      pubDate: new Date(note.data.date),
      link: `/notes/${note.id}`,
    })),
  });
}
