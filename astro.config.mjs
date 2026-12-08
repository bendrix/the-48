import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';

export default defineConfig({
  site: 'https://the-48.pages.dev',
  output: 'static',
  adapter: cloudflare(),
  build: {
    format: 'directory',
  },
});
