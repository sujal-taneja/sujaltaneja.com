import rss from '@astrojs/rss';
import { SITE } from '../data/site.js';

// Notes are in progress. When the first one ships, add a content collection for notes
// and map its entries into `items` here: { title, description, pubDate, link }.
export function GET(context) {
  return rss({
    title: `${SITE.name}: notes`,
    description: 'Long write-ups of how my projects work, with the queries, the code and the numbers.',
    site: context.site,
    items: [],
  });
}
