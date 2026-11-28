// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://sujaltaneja.com',
  trailingSlash: 'never',
  integrations: [mdx(), sitemap()],
});
