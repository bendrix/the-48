import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const safeDate = z.preprocess((val) => {
  if (val === '' || val === null || val === undefined) return undefined;
  return val;
}, z.union([z.date(), z.string()]).optional());

const safeString = z
  .string()
  .nullable()
  .optional()
  .transform((v) => (v && v.trim() ? v.trim() : undefined));

const safeStringList = z.preprocess((val) => {
  if (!val) return [];
  if (Array.isArray(val)) {
    return val.map((item) => String(item ?? '').trim()).filter(Boolean);
  }
  if (typeof val === 'string') {
    return val
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}, z.array(z.string()).default([]));

const blockSchema = z
  .object({
    _block: z.string().optional(),
    type: z.string().optional(),
    quote: safeString,
    attribution: safeString,
    youtube_url: safeString,
    caption: safeString,
    heading: safeString,
    text: safeString,
    button_label: safeString,
    button_url: safeString,
  })
  .passthrough();

const seoSchema = z
  .object({
    meta_title: safeString,
    meta_description: safeString,
    og_image: safeString,
    noindex: z
      .boolean()
      .nullable()
      .optional()
      .transform((v) => Boolean(v)),
  })
  .nullable()
  .optional();

const posts = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    status: z
      .string()
      .nullable()
      .optional()
      .transform((v) => (v && v.trim() ? v.trim().toLowerCase() : undefined)),
    draft: z
      .boolean()
      .nullable()
      .optional()
      .transform((v) => (v === null || v === undefined ? undefined : Boolean(v))),
    date: safeDate,
    updated: safeDate,
    category: z
      .string()
      .nullable()
      .optional()
      .transform((v) => (v && v.trim() ? v.trim() : 'news')),
    tags: safeStringList,
    excerpt: safeString,
    description: safeString,
    key_takeaways: safeStringList,
    featured_image: safeString,
    featured_alt: safeString,
    cover: safeString,
    image: safeString,
    author: z
      .string()
      .nullable()
      .optional()
      .transform((v) => (v && v.trim() ? v.trim() : 'The 48 Film Festival')),
    pinned: z
      .boolean()
      .nullable()
      .optional()
      .transform((v) => Boolean(v)),
    blocks: z
      .array(blockSchema)
      .nullable()
      .optional()
      .transform((v) => (Array.isArray(v) ? v : [])),
    seo: seoSchema,
  }),
});

export const collections = { posts };
