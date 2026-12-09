import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';

const SITE_URL = process.env.SITE_URL || 'https://the48filmfest.ca';

export default defineConfig({
  site: SITE_URL,
  output: 'static',
  adapter: cloudflare(),
  build: {
    format: 'directory',
  },
  vite: {
    build: {
      cssMinify: true,
    },
  },
});
