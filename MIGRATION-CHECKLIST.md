# The 48 Film Festival — v8 Astro Build (Migration Checklist)

## 1. Copy Your 15 Existing Images Into `public/images/`
The 16 images from your v7 ZIP are already inside `public/images/`.
Copy these 15 additional images from your existing GitHub `images/` folder into `public/images/`:
- 48-crowd-2025.jpg
- canada-challenges-collage.jpg
- community-call-still.jpg
- fade-in-screenplay-tee.jpg
- faders-purple.jpg
- independent-filmmaker-mug.jpg
- l-cut-j-cut-hoodies.jpg
- lenses-copper.jpg
- media-offline-hoodie.jpg
- merch-banner-triptych.jpg
- mic-amber.jpg
- official-48-anorak.jpg
- official-48-magenta-tee.jpg
- permit-beanie.jpg
- permit-wink-hoodie.jpg

## 2. Clean Old Eleventy Root Files on GitHub
When uploading this Astro build to GitHub, delete the old root `.eleventy.js`, `_includes/`, `posts/`, and old root `*.html` files so GitHub only holds the clean Astro structure.

## 3. Update Two Settings in Cloudflare Pages
In Cloudflare Pages -> Settings -> Builds & deployments:
- **Build command:** `npm run build`
- **Build output directory:** `dist`
(A `wrangler.jsonc` is also included for Cloudflare Workers with Static Assets when we add Stage 2 & Stage 3 API routes.)
