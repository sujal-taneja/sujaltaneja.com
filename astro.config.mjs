// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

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
    plugins: [tailwindcss()],
  },
});
