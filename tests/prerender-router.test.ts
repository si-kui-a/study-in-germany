import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { legacyHashTarget } from '../src/lib/legacyHash';

// PR3 of the 2026-11-30 SEO plan: BrowserRouter + build-time prerender + per-question FAQ pages.
const root = fileURLToPath(new URL('../', import.meta.url));
const read = (p: string) => readFileSync(join(root, p), 'utf8');

describe('PR3: path routing, prerender, FAQ pages', () => {
  it('old #/ links map to path URLs; in-page anchors are left alone', () => {
    expect(legacyHashTarget('/study-in-germany/', '#/schools/x?view=1')).toBe('/study-in-germany/schools/x?view=1');
    expect(legacyHashTarget('/', '#/faq')).toBe('/faq');
    expect(legacyHashTarget('/study-in-germany/', '#main-content')).toBeNull();
    expect(legacyHashTarget('/study-in-germany/', '')).toBeNull();
  });

  it('client uses BrowserRouter with the site base and redirects legacy hashes', () => {
    const main = read('src/main.tsx');
    expect(main).toMatch(/<BrowserRouter basename=\{import\.meta\.env\.BASE_URL\}>/);
    expect(main).toMatch(/legacyHashTarget\(import\.meta\.env\.BASE_URL, window\.location\.hash\)/);
    expect(read('src/App.tsx')).not.toMatch(/HashRouter/);
    expect(read('vite.config.ts')).toMatch(/base: BASE_PATH/);
  });

  it('no hash-route URLs remain in source or llms.txt', () => {
    expect(read('src/pages/MyProfile.tsx')).not.toMatch(/#\//);
    expect(read('public/llms.txt')).not.toMatch(/study-in-germany\/#\//);
  });

  it('build prerenders every public route and writes the sitemap', () => {
    expect(JSON.parse(read('package.json')).scripts.build).toMatch(/vite build --ssr src\/entry-server\.tsx .*node scripts\/prerender\.mjs/);
    const prerender = read('scripts/prerender.mjs');
    expect(prerender).toMatch(/sitemap\.xml/);
    expect(prerender).toMatch(/process\.exit\(1\)/);
  });

  it('each FAQ question has a routed page and JSON-LD', () => {
    expect(read('src/App.tsx')).toMatch(/path="\/faq\/:id" element=\{<FaqQuestion \/>\}/);
    const entry = read('src/entry-server.tsx');
    expect(entry).toMatch(/FAQ_ENTRIES\.map\(\(f\) =>\s*page\(`\/faq\/\$\{f\.id\}`/);
    expect(entry).toMatch(/'@type': 'FAQPage'/);
    const faq: { id?: string }[] = JSON.parse(read('src/data/faq.json'));
    expect(faq.every((f) => typeof f.id === 'string' && f.id.length > 0)).toBe(true);
  });

  it('search results link to the single-question page', () => {
    expect(read('src/lib/search.ts')).toMatch(/url: `\/faq\/\$\{f\.id\}`/);
  });
});
