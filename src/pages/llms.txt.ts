import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import {
  sortPublishedPosts,
  getPostTimestamp,
  getCategoryInfo,
} from '../lib/posts';

export const prerender = false;

const CANONICAL_ORIGIN = 'https://the48filmfest.ca';

export const GET: APIRoute = async () => {
  const allPosts = await getCollection('posts').catch(() => []);
  const published = sortPublishedPosts(allPosts).filter((p) => !p.data.seo?.noindex);
  const recentPosts = published.slice(0, 8);

  const newsLines = recentPosts.length
    ? recentPosts.map((post) => {
        const ts = getPostTimestamp(post);
        const datePart = ts.iso ? ts.iso.slice(0, 10) : 'Recent';
        const cat = getCategoryInfo(post.data.category).label;
        return `- [${post.data.title}](${CANONICAL_ORIGIN}/posts/${post.id}/) (${datePart} — ${cat})`;
      })
    : [`- Visit [Latest News](${CANONICAL_ORIGIN}/blog/) for upcoming 2026 season announcements and filmmaker spotlights.`];

  const body = [
    '# The 48 Film Festival',
    '',
    '> One Weekend. One Story. You Have 48 Hours! A Canada-wide 48-hour independent film challenge born in Winnipeg, Manitoba.',
    '',
    '## Overview',
    '- **Launched:** 2020 in Winnipeg, Manitoba (Canada-wide)',
    '- **Producer:** 10 Million Squares Inc. (incorporated nonprofit, Winnipeg, MB, Canada)',
    '- **Founder & Director:** Ben T. Williams',
    '- **Format:** Filmmakers write, shoot, direct, cut, and score an original short film in 48 hours (Friday 6 PM "The Key" prompt to Sunday 6 PM delivery) and premiere it on a real cinema screen.',
    '- **Impact:** 180+ original Manitoba shorts produced to date, $25,000+ paid directly to local artists, 550+ Manitoba screening attendees in 2025, and 25+ Canada-wide film co-op and festival partners (including Gimli International Film Festival, CCFM, Winnipeg Film Group, ACTRA Manitoba, Directors Guild of Canada, Film Training Manitoba, On Screen Manitoba, National Screen Institute, and TIFF Bell Lightbox).',
    '- **Commerce, Box Office & Support:** Two-room storefront at `/shop/` combining Official Filmic Merch (100% nonprofit fundraiser supporting independent cinema across Canada, screenings, artist honorariums, and programming; all-in CAD pricing with Canada & US shipping and taxes included via Printful) and the Festival Box Office (screening tickets, seasonal 48-hour team registration, and live community fundraisers/bake sales/silent auctions), plus Community Sponsorships ($50–$2,000 CAD) processed securely via Square.',
    '- **Accessibility & Inclusion:** Committed to ABAR, DEI, and all languages (including Indigenous languages, French, and English with extra subtitling time). Built to WCAG 2.2 AA and The Accessibility for Manitobans Act (AMA) standards, with alternate formats available on request.',
    '',
    '## Key Pages',
    `- [Home](${CANONICAL_ORIGIN}/): Festival overview, 48-hour challenge steps, interactive 13-region Canada network map, and Get in the Loop signup.`,
    `- [About](${CANONICAL_ORIGIN}/about/): History, leadership & board, volunteers, Manitoba + Canada-wide partner network, ABAR/DEI policy, and press kits.`,
    `- [Enter The 48](${CANONICAL_ORIGIN}/how-it-works/): Rules, Friday 6 PM–Sunday 6 PM timeline, filmmaker support engine, and Quick Answers FAQ.`,
    `- [Showcase](${CANONICAL_ORIGIN}/showcase/): Official trailer, community launch reel, alumni film spotlights, and Real Voices testimonials.`,
    `- [Support & Sponsors](${CANONICAL_ORIGIN}/sponsors/): In-kind partnerships, open community donations, volunteer roles, sponsorship tiers ($50–$2,000 CAD), and community voices.`,
    `- [Filmic Merch Shop](${CANONICAL_ORIGIN}/shop/): Official filmmaker apparel, headwear, mugs, and stickers (all-in CAD pricing with Canada & US shipping and taxes included; 100% nonprofit fundraiser supporting independent cinema across Canada, screenings, artist honorariums, and programming).`,
    `- [Festival Box Office — Tickets & Events](${CANONICAL_ORIGIN}/shop/#tickets-events): Screening night tickets, seasonal 48-hour team registration, and live Table QR community fundraisers & pay-it-forward seats.`,
    `- [News](${CANONICAL_ORIGIN}/blog/): Festival announcements, filmmaker spotlights, press releases, community news, and events (with category & hashtag topic archives).`,
    `- [Contact](${CANONICAL_ORIGIN}/contact/): Direct inquiries, custom overseas/extended-size merch orders, and Manitoba AMA alternate format requests.`,
    `- [Accessibility (AMA)](${CANONICAL_ORIGIN}/accessibility/): Manitoba AMA & WCAG 2.2 AA commitment, venue accommodations, and alternate format requests.`,
    `- [Privacy Policy](${CANONICAL_ORIGIN}/privacy/): Canadian CASL & PIPEDA privacy disclosures.`,
    `- [Sitemap](${CANONICAL_ORIGIN}/sitemap/): Complete human-readable site directory.`,
    '',
    '## Official Downloads & Machine-Readable Feeds',
    `- [2026 Sponsorship Dossier (PDF)](${CANONICAL_ORIGIN}/assets/docs/the48-sponsorship-2026.pdf): Official sponsorship overview and benefits.`,
    `- [Official Logo Kit (.zip)](${CANONICAL_ORIGIN}/assets/docs/the48-logo-kit.zip): Verified press and partner brand marks.`,
    `- [Complete AI & Press Dossier (/llms-full.txt)](${CANONICAL_ORIGIN}/llms-full.txt): Full plain-Markdown festival reference (rules, sponsorship tier table, FAQ, nonprofit commerce terms, and news excerpts).`,
    `- [RSS News Feed (/feed.xml)](${CANONICAL_ORIGIN}/feed.xml): Syndicated news feed.`,
    `- [XML Sitemap (/sitemap.xml)](${CANONICAL_ORIGIN}/sitemap.xml): Canonical search engine index.`,
    '',
    '## Latest Published News (Auto-Updated)',
    ...newsLines,
    '',
  ].join('\n');

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
