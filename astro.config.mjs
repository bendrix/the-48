import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://the-48.pages.dev',
  output: 'static',
  build: {
    format: 'directory',
  },
});
