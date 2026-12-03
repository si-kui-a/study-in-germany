// Build step after `vite build` and `vite build --ssr src/entry-server.tsx`:
// writes one static HTML file per public route, sitemap.xml and the 404.html
// SPA fallback. Fails the build when a route renders empty or as the 404 page,
// so a broken route cannot ship silently.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BASE_PATH, SITE_URL } from '../site.config.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = join(root, 'dist');
const ssrEntry = join(root, 'dist-ssr', 'entry-server.js');

// Some components read storage during render. Prerendered HTML should show what a
// first-time visitor sees, so give them empty in-memory storage instead of
// patching each component.
class MemoryStorage {
  #m = new Map();
  get length() { return this.#m.size; }
  key(i) { return [...this.#m.keys()][i] ?? null; }
  getItem(k) { return this.#m.has(k) ? this.#m.get(k) : null; }
  setItem(k, v) { this.#m.set(k, String(v)); }
  removeItem(k) { this.#m.delete(k); }
  clear() { this.#m.clear(); }
}
globalThis.localStorage = new MemoryStorage();
globalThis.sessionStorage = new MemoryStorage();
const { render, routeMeta } = await import(pathToFileURL(ssrEntry).href);

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// JSON-LD sits inside <script>; escaping "<" keeps "</script>" in data from closing it.
const jsonLd = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
// Trailing slash: GitHub Pages serves faq/index.html at /faq/ and redirects /faq.
const pageUrl = (path) => (path === '/' ? SITE_URL : `${SITE_URL}${path.slice(1)}/`);

const template = readFileSync(join(dist, 'index.html'), 'utf8');
for (const marker of ['<div id="root"></div>', '<title>', '<meta name="description"', '</head>']) {
  if (!template.includes(marker)) throw new Error(`prerender: index.html lost marker ${marker}`);
}
// Routes not prerendered (e.g. /my-profile) fall back to the plain SPA shell.
writeFileSync(join(dist, '404.html'), template);

const routes = routeMeta(SITE_URL);
// BreadcrumbList from the URL hierarchy: every ancestor path that is itself a
// prerendered route becomes a crumb (/edu/visa -> 首頁 > 赴德指南 > 簽證).
// The "｜section" suffix in a child's name is dropped; the parent crumb already says it.
const nameOf = new Map(routes.map((r) => [r.path, r.name.split('｜')[0]]));
function breadcrumbLd(path) {
  const segs = path.split('/').filter(Boolean);
  const trail = ['/', ...segs.map((_, i) => `/${segs.slice(0, i + 1).join('/')}`)].filter((p) => nameOf.has(p));
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: nameOf.get(p), item: pageUrl(p) })),
  };
}
const failures = [];
for (const r of routes) {
  const body = render(r.path, BASE_PATH);
  if (!body.includes('id="main-content"') || body.includes('找不到這個頁面') || body.includes('找不到這個主題')) {
    failures.push(r.path);
    continue;
  }
  const canonicalUrl = pageUrl(r.canonicalPath ?? r.path); // chain branch pages defer to their chain page
  const head = [
    `<link rel="canonical" href="${esc(canonicalUrl)}" />`,
    `<meta property="og:url" content="${esc(canonicalUrl)}" />`,
    r.jsonLd ? `<script type="application/ld+json">${jsonLd(r.jsonLd)}</script>` : '',
    r.path === '/' ? '' : `<script type="application/ld+json">${jsonLd(breadcrumbLd(r.path))}</script>`,
  ].filter(Boolean).join('\n    ');
  const html = template
    .replace('<div id="root"></div>', `<div id="root">${body}</div>`)
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(r.title)}</title>`)
    .replace(/<meta name="description" content="[^"]*"/, `<meta name="description" content="${esc(r.description)}"`)
    .replace(/<meta property="og:title" content="[^"]*"/, `<meta property="og:title" content="${esc(r.title)}"`)
    .replace(/<meta property="og:description" content="[^"]*"/, `<meta property="og:description" content="${esc(r.description)}"`)
    .replace('</head>', `    ${head}\n  </head>`);
  const out = r.path === '/' ? join(dist, 'index.html') : join(dist, r.path.slice(1), 'index.html');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, html);
}
if (failures.length) {
  console.error(`prerender: ${failures.length} route(s) rendered empty or as not-found:\n- ${failures.join('\n- ')}`);
  process.exit(1);
}

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${routes.filter((r) => !r.canonicalPath).map((r) => `  <url><loc>${esc(pageUrl(r.path))}</loc>${r.lastmod ? `<lastmod>${esc(r.lastmod)}</lastmod>` : ''}</url>`).join('\n')}
</urlset>
`;
writeFileSync(join(dist, 'sitemap.xml'), sitemap);
writeFileSync(join(dist, 'robots.txt'), `${readFileSync(join(dist, 'robots.txt'), 'utf8').trimEnd()}\nSitemap: ${SITE_URL}sitemap.xml\n`);
rmSync(join(root, 'dist-ssr'), { recursive: true, force: true });
console.log(`prerender: ${routes.length} routes, sitemap.xml, 404.html`);
