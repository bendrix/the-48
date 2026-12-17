import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import {
  sortPublishedPosts,
  getPostTimestamp,
  getCategoryInfo,
  getPostExcerpt,
} from '../lib/posts';

export const prerender = false;

const CANONICAL_ORIGIN = 'https://the48filmfest.ca';

export const GET: APIRoute = async () => {
  const allPosts = await getCollection('posts').catch(() => []);
  const published = sortPublishedPosts(allPosts).filter((p) => !p.data.seo?.noindex);
  const recentPosts = published.slice(0, 12);

  const newsSection = recentPosts.length
    ? recentPosts
        .map((post) => {
          const ts = getPostTimestamp(post);
          const datePart = ts.iso ? ts.iso.slice(0, 10) : 'Recent';
          const cat = getCategoryInfo(post.data.category).label;
          const excerpt = getPostExcerpt(post);
          return [
            `### ${post.data.title}`,
            `- **Date:** ${datePart} | **Category:** ${cat}`,
            `- **URL:** ${CANONICAL_ORIGIN}/posts/${post.id}/`,
            excerpt ? `- **Summary:** ${excerpt}` : '',
          ]
            .filter(Boolean)
            .join('\n');
        })
        .join('\n\n')
    : `No news articles published yet. Visit ${CANONICAL_ORIGIN}/blog/ for upcoming season announcements.`;

  const body = [
    '# The 48 Film Festival ,  Complete Reference Dossier (llms-full.txt)',
    '',
    '> One Weekend. One Story. You Have 48 Hours! A Canada-wide 48-hour independent film challenge born in Winnipeg, Manitoba.',
    '',
    `- **Canonical Website:** ${CANONICAL_ORIGIN}/`,
    `- **Compact Index:** ${CANONICAL_ORIGIN}/llms.txt`,
    '- **Producer:** 10 Million Squares Inc. (Incorporated Nonprofit ,  Winnipeg, MB, Canada)',
    '- **Founder & Director:** Ben T. Williams',
    '- **Contact:** ben@the48filmfest.ca',
    '',
    '## 1. Mission, History & Verified Impact',
    '- **Launched:** 2020 in Winnipeg, Manitoba (Canada-wide).',
    '- **Core Mission:** Lower barriers to independent filmmaking by giving emerging and seasoned creators one shared weekend to write, shoot, direct, cut, and score an original short film, and watch it premiere on a real cinema screen.',
    '- **Verified Impact Metrics:**',
    '  - 180+ original Manitoba short films created to date.',
    '  - $25,000+ paid directly to local artists, technicians, and crew.',
    '  - 550+ Manitoba screening attendees in 2025.',
    '  - 25+ Canada-wide film co-op, union, and festival partners.',
    '- **Key Partners & Supporters:** Gimli International Film Festival, Centre culturel franco-manitobain (CCFM), Winnipeg Film Group, TIFF Bell Lightbox, National Screen Institute, ACTRA Manitoba, Directors Guild of Canada (DGC), Film Training Manitoba, and On Screen Manitoba.',
    '',
    '## 2. How The 48-Hour Challenge Works',
    `- **Full Guide:** ${CANONICAL_ORIGIN}/how-it-works/`,
    '- **Kickoff (Friday 6:00 PM):** Registered teams receive an emailed creative prompt called **The Key**, officially starting the 48-hour clock.',
    '- **Production Window (Friday 6:00 PM – Sunday 6:00 PM):** Teams write, shoot, direct, edit, and score an original short film within 48 hours, on a phone or a full cinema rig.',
    '- **Premiere & Encore Screenings:** Completed shorts premiere in packed theatres, including the annual CCFM Encore Screening & Awards Ceremony in Winnipeg and showcases at Gimli International Film Festival.',
    '- **Filmmaker Support Engine:** City filming permit and safety coordination, Winnipeg Film Group gear/studio/training access, production union mentorship, DGC recognition, and community actor/crew connections.',
    '',
    '## 3. Sponsorship Tiers & Community Support (CAD)',
    `- **Support Page:** ${CANONICAL_ORIGIN}/sponsors/`,
    '- **Payment Processing:** Secure in-site Square Web Payments SDK with automatic first-party Square Hosted Checkout (`square.link`) fallback for privacy-shielded browsers. Open Community Support accepts any custom CAD amount starting at $1 CAD.',
    '',
    '| Tier | Contribution (CAD) | Key Benefits |',
    '| :--- | :--- | :--- |',
    '| **Friend of the Festival** | $50 CAD | Named Friend of the Festival plus 2 complimentary screening tickets. |',
    '| **Artist Supporter** | $150 CAD | Announced live at the event; covers emcee honorarium or 10 local artist tickets, plus 4 comp tickets and promo credit. |',
    '| **Print & Stage Partner** | $250 CAD | Covers print marketing or Event Manager honorarium, company banner at venue, plus lower-tier benefits. |',
    '| **Crew & Volunteer Host** | $500 CAD | Feeds all festival staff and 30+ volunteers, company banner displayed at the venue, plus all community-tier benefits. |',
    '| **Official CCFM Sponsor** | $1,000 CAD | Named Official Sponsor, funds staff and support honorariums, 10 complimentary tickets, plus custom promotion of your choice. |',
    '| **Headlining Sponsor** | $2,000 CAD | Covers the lion’s share of venue rental, named Headlining Sponsor, 10 complimentary tickets, and customized promo package. |',
    '',
    '- **In-Kind Partnerships & Volunteers:** Organizations can also partner with venues, catering, gear, or services, or join as festival volunteers and interns.',
    '',
    '## 4. Filmic Merch Shop & Festival Box Office (Nonprofit Fundraiser)',
    `- **Storefront URL:** ${CANONICAL_ORIGIN}/shop/`,
    `- **Box Office Direct URL:** ${CANONICAL_ORIGIN}/shop/#tickets-events`,
    '- **Two-Room Storefront Architecture:**',
    '  1. **Filmic Merch (`01 // STOREFRONT`):** Official filmmaker tees, hoodies, packable windbreakers, hats, toques, mugs, and kiss-cut sticker sheets fulfilled on demand via Printful (prioritizing Canadian fulfillment).',
    '  2. **Tickets & Events (`02 // BOX OFFICE`):** Screening night tickets, seasonal 48-hour team registration, and live Table QR Fast-Pay for community bake sales, silent auction settlements, and pay-it-forward filmmaker seats.',
    '- **All-In CAD Pricing & Shipping Policy:**',
    '  - Active online shipping regions: **Canada (CA) and United States (US) only**.',
    '  - **No surprise fees at checkout:** Every displayed CAD retail price already includes standard tracked shipping (2–5 business days production + standard tracked delivery) and applicable taxes.',
    '  - **100% Nonprofit Fundraiser:** Every purchase directly supports independent cinema across Canada, accessible local and Canada-wide screenings, artist honorariums, and programming through 10 Million Squares Inc.',
    `  - **Custom Orders (Overseas or Extended Sizes 3XL–4XL):** Buyers outside Canada/US or needing sizes beyond standard online options can contact ${CANONICAL_ORIGIN}/contact/ for a custom Printful order.`,
    '',
    '## 5. Frequently Asked Questions',
    '- **Q: Who owns the rights to the films made in The 48?**',
    '  **A:** You do. Filmmakers retain ownership of their work while granting The 48 screening rights for festival showcases.',
    '- **Q: Can first-time filmmakers enter?**',
    '  **A:** Yes. Shoot on a phone or a cinema rig. The 48-hour clock levels the playing field for first-time and seasoned crews alike.',
    '- **Q: What languages are allowed in the challenge?**',
    '  **A:** All languages are welcomed, including Indigenous languages, French, and English, with extra post-48-hour time granted specifically for subtitling.',
    '- **Q: How does the Friday 6 PM start work?**',
    '  **A:** Registered teams receive an emailed special instruction called The Key right at 6 PM Friday, unlocking the creative prompt and starting the 48-hour countdown.',
    '- **Q: How does buying Filmic Merch or sponsoring support the festival?**',
    '  **A:** The 48 Film Festival is produced by 10 Million Squares Inc., an incorporated Manitoba nonprofit. Every merch order and sponsorship contribution directly funds local artist honorariums, accessible community screenings, and festival operations.',
    '- **Q: How do I request an accessible or alternate format?**',
    `  **A:** All sponsorship tiers and key documents are published in accessible HTML meeting WCAG 2.2 AA and Manitoba AMA standards. For alternate formats, email ben@the48filmfest.ca or visit ${CANONICAL_ORIGIN}/contact/.`,
    '',
    '## 6. Inclusion, Accessibility, Privacy & Official Press Assets',
    '- **ABAR & DEI Commitment:** Committed to Anti-Black and Anti-Indigenous Racism (ABAR), equity, and lowering financial and logistical barriers for independent filmmakers.',
    '- **Accessibility:** Designed to WCAG 2.2 AA and The Accessibility for Manitobans Act (AMA) standards (`https://the48filmfest.ca/accessibility/`).',
    `- **Privacy & Anti-Spam:** Compliant with Canadian CASL and PIPEDA standards (${CANONICAL_ORIGIN}/privacy/).`,
    `- **2026 Sponsorship Dossier (PDF):** ${CANONICAL_ORIGIN}/assets/docs/the48-sponsorship-2026.pdf`,
    `- **Official Logo Kit (.zip):** ${CANONICAL_ORIGIN}/assets/docs/the48-logo-kit.zip`,
    '- **Official Social Channels:** Facebook Group (`facebook.com/groups/the48filmfest`), Instagram (`@the48filmfest`), YouTube (`@The48FilmFest`), TikTok (`@the48filmfest`), Spotify (`sptfy.bio/the48`).',
    '',
    '## 7. Latest Published News & Announcements (Auto-Updated)',
    newsSection,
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
