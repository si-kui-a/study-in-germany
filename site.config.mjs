// Single source for the public site URL. The Vite base path, canonical links and
// sitemap all derive from it. Override with SITE_URL when the site moves hosts
// (e.g. Cloudflare Pages on a root domain) so no other file needs editing.
export const SITE_URL = (process.env.SITE_URL ?? 'https://si-kui-a.github.io/study-in-germany/')
  .replace(/\/?$/, '/');
export const BASE_PATH = new URL(SITE_URL).pathname;
