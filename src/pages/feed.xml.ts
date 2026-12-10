import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';

export const prerender = false;

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export const GET: APIRoute = async ({ url }) => {
  const origin = url.origin || 'https://the48filmfest.ca';
  const posts = await getCollection('posts').catch(() => []);
  const published = posts
    .filter((p) => !p.data.draft)
    .sort((a, b) => {
      const da = a.data.date ? a.data.date.getTime() : 0;
      const db = b.data.date ? b.data.date.getTime() : 0;
      if (db !== da) return db - da;
      return b.id.localeCompare(a.id);
    });

  const items = published
    .map((post) => {
      const link = `${origin}/posts/${post.id}/`;
      const pubDate = post.data.date ? post.data.date.toUTCString() : new Date().toUTCString();
      const desc = post.data.description || post.data.excerpt || 'Latest news from The 48 Film Festival.';
      return [
        '    <item>',
        `      <title>${escapeXml(post.data.title)}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
        `      <pubDate>${pubDate}</pubDate>`,
        `      <description>${escapeXml(String(desc))}</description>`,
        '    </item>',
      ].join('\n');
    })
    .join('\n');

  const rss = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    '    <title>The 48 Film Festival — Latest News</title>',
    `    <link>${origin}/blog/</link>`,
    `    <atom:link href="${origin}/feed.xml" rel="self" type="application/rss+xml" />`,
    '    <description>Announcements, filmmaker spotlights, and screening news from The 48 Film Festival in Winnipeg, Manitoba and across Canada.</description>',
    '    <language>en-ca</language>',
    items,
    '  </channel>',
    '</rss>',
  ].join('\n');

  return new Response(rss, {
    status: 200,
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
