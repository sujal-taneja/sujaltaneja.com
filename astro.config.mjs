// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { loadEnv } from 'vite';

// Vercel runs api/ in production. This serves the Spotify one in `astro dev` too.
const devNowPlaying = {
  name: 'dev-now-playing',
  /** @param {import('vite').ViteDevServer} server */
  configureServer(server) {
    const env = loadEnv('development', process.cwd(), 'SPOTIFY_');
    server.middlewares.use('/api/now-playing', async (req, res) => {
      Object.assign(process.env, env);
      const { default: handler } = await server.ssrLoadModule('/api/now-playing.ts');
      await handler(req, res);
    });
  },
};

export default defineConfig({
  site: 'https://sujaltaneja.com',
  trailingSlash: 'never',
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'viewport',
  },
  integrations: [mdx(), react(), sitemap()],
  markdown: {
    shikiConfig: {
      defaultColor: false,
      themes: {
        latte: 'catppuccin-latte',
        frappe: 'catppuccin-frappe',
        macchiato: 'catppuccin-macchiato',
        mocha: 'catppuccin-mocha',
      },
    },
  },
  vite: {
    plugins: [tailwindcss(), devNowPlaying],
  },
});
