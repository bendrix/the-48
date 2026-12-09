import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';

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
  '/sitemap/',
];

export const GET: APIRoute = async ({ url }) => {
  const origin = url.origin || 'https://the48filmfest.ca';
  const posts = await getCollection('posts').catch(() => []);
  const postRoutes = posts
    .filter((p) => !p.data.draft)
    .map((p) => `/posts/${p.id}/`);

  const allUrls = [...STATIC_ROUTES, ...postRoutes];
  const today = new Date().toISOString().split('T')[0];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allUrls
  .map(
    (path) => `  <url>
    <loc>${origin}${path}</loc>
    <lastmod>${today}</lastmod>
  </url>`
  )
  .join('\n')}
</urlset>`;

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
