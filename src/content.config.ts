import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const safeDate = z.preprocess((val) => {
  if (val === '' || val === null || val === undefined) return undefined;
  return val;
}, z.union([z.date(), z.string()]).optional());

const posts = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    category: z.string().nullable().optional().transform((v) => v || 'News'),
    date: safeDate,
    cover: z.string().nullable().optional().transform((v) => v || undefined),
    image: z.string().nullable().optional().transform((v) => v || undefined),
    draft: z.boolean().nullable().optional().transform((v) => Boolean(v)),
    description: z.string().nullable().optional().transform((v) => v || undefined),
    excerpt: z.string().nullable().optional().transform((v) => v || undefined),
  }),
});

export const collections = { posts };
