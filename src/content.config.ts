import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const posts = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    category: z.string().optional().default('News'),
    date: z.coerce.date().optional(),
    cover: z.string().optional(),
    image: z.string().optional(),
    draft: z.boolean().optional().default(true),
  }),
});

export const collections = { posts };
