import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const projects = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    order: z.number(),
    short: z.string().optional(), // for the index on home
    summary: z.string(),
    plain: z.string().optional(), // the summary in the lists, where the full one is too technical
    category: z.enum(['systems', 'ai', 'product', 'oss']),
    year: z.string(),
    status: z.enum(['shipped', 'wip', 'upcoming']).default('shipped'),
    featured: z.boolean().default(false), // on the homepage
    listed: z.boolean().default(true), // false: it has a page, but no list shows it
    stack: z.array(z.string()),
    previewType: z.enum(['tardi', 'dendro', 'xchat', 'meow', 'isthatcat']),
    accent: z.string().default('#cba6f7'),
    caption: z.string().optional(), // under its picture
    noLinks: z.string().optional(), // why there is nothing to open
    links: z.object({
      live: z.string().optional(),
      docs: z.string().optional(),
      app: z.string().optional(),
      github: z.string().optional(),
      greasyfork: z.string().optional(),
      download: z.string().optional(),
      note: z.string().optional(),
    }),
  }),
});

const notes = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/notes' }),
  schema: z.object({
    title: z.string(),
    short: z.string().optional(), // for the index on home
    summary: z.string(),
    date: z.string(),
    readingTime: z.string(),
    cover: z.string().optional(),
    tags: z.array(z.string()).default([]),
    featured: z.boolean().default(false),
    draft: z.boolean().default(false),
  }),
});

export const collections = { projects, notes };
