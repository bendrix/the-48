import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { getPostTimestamp } from '../lib/posts';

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
  '/sitemap/',
];

export const GET: APIRoute = async ({ url }) => {
  const origin = url.origin || 'https://the48filmfest.ca';
  const today = new Date().toISOString().split('T')[0];

  const posts = await getCollection('posts').catch(() => []);
  const postEntries = posts
    .filter((p) => !p.data.draft)
    .map((p) => ({
      path: `/posts/${p.id}/`,
      lastmod: getPostTimestamp(p).iso ? getPostTimestamp(p).iso.slice(0, 10) : today,
    }));

  const entries = [
    ...STATIC_ROUTES.map((path) => ({ path, lastmod: today })),
    ...postEntries,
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
