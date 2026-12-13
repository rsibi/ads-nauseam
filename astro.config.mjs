// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  // Plain static output: Cloudflare Pages just serves the `dist/` folder.
  output: 'static',
  // Always ship JS/CSS as separate files (never inlined) so the strict
  // Content-Security-Policy in public/_headers can block inline scripts.
  build: { inlineStylesheets: 'never' },
  vite: { build: { assetsInlineLimit: 0 } },
});
