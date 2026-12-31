// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://jerrod.ca',
  integrations: [
    sitemap({
      filter: (page) => {
        const path = new URL(page).pathname;
        return !path.startsWith('/f1sd/') &&
               !path.startsWith('/statecup/') &&
               !path.startsWith('/home-backups/');
      },
    }),
  ],
});
