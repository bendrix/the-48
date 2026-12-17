import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import {
  CATEGORY_DEFINITIONS,
  sortPublishedPosts,
  getPostTimestamp,
  getAllTags,
} from '../lib/posts';

export const prerender = false;

const STATIC_ROUTES = [
  '/',
  '/about/',
  '/how-it-works/',
  '/showcase/',
  '/sponsors/',
  '/shop/',
  '/blog/',
  '/contact/',
  '/privacy/',
  '/accessibility/',
  '/fr/',
  '/sitemap/',
];

export const GET: APIRoute = async ({ url }) => {
  const origin = url.origin || 'https://the48filmfest.ca';
  const today = new Date().toISOString().split('T')[0];

  const posts = await getCollection('posts').catch(() => []);
  const published = sortPublishedPosts(posts).filter((p) => !p.data.seo?.noindex);

  const postEntries = published.map((p) => {
    const iso = getPostTimestamp(p).iso;
    return {
      path: `/posts/${p.id}/`,
      lastmod: iso ? iso.slice(0, 10) : today,
    };
  });

  const tagEntries = getAllTags(published).map((tag) => ({
    path: `/blog/tag/${tag.slug}/`,
    lastmod: today,
  }));

  const categoryEntries = CATEGORY_DEFINITIONS.map((cat) => ({
    path: `/blog/category/${cat.slug}/`,
    lastmod: today,
  }));

  const entries = [
    ...STATIC_ROUTES.map((path) => ({ path, lastmod: today })),
    ...postEntries,
    ...categoryEntries,
    ...tagEntries,
  ];

  const urlNodes = entries
    .map(
      (entry) =>
        `  <url>\n    <loc>${origin}${entry.path}</loc>\n    <lastmod>${entry.lastmod}</lastmod>\n  </url>`
    )
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlNodes}\n</urlset>`;

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
