// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { loadEnv } from 'vite';

// Vercel runs api/ in production. This serves the Spotify ones in `astro dev` too.
const devSpotify = {
  name: 'dev-spotify',
  /** @param {import('vite').ViteDevServer} server */
  configureServer(server) {
    const env = loadEnv('development', process.cwd(), 'SPOTIFY_');
    for (const name of ['now-playing', 'radio']) {
      server.middlewares.use(`/api/${name}`, async (req, res) => {
        Object.assign(process.env, env);
        const { default: handler } = await server.ssrLoadModule(`/api/${name}.ts`);
        await handler(req, res);
      });
    }
  },
};

export default defineConfig({
  site: 'https://sujaltaneja.com',
  trailingSlash: 'never',
  // covers of new manhwas get fetched from here while the site is built
  image: { remotePatterns: [{ protocol: 'https', hostname: '**.anilist.co' }] },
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
    plugins: [tailwindcss(), devSpotify],
  },
});
