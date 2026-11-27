import { defineConfig } from 'astro/config';
// Netlify serves the site at the root. Set SITE to the real domain at cutover.
export default defineConfig({
  site: process.env.SITE || 'https://findyournashvilleapartment.com',
  base: process.env.BASE || '/',
  trailingSlash: 'ignore',
  build: { format: 'directory', assets: 'assets' },
});
