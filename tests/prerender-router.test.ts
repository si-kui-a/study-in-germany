import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { legacyHashTarget } from '../src/lib/legacyHash';
import { FAQ_PAGE_MIN_CHARS, faqHasOwnPage, faqPath, type FaqEntry } from '../src/lib/faq';

// PR3 of the 2026-11-30 SEO plan: BrowserRouter + build-time prerender + per-question FAQ pages.
const root = fileURLToPath(new URL('../', import.meta.url));
const read = (p: string) => readFileSync(join(root, p), 'utf8');

describe('PR3: path routing, prerender, FAQ pages', () => {
  it('old #/ links map to path URLs; in-page anchors are left alone', () => {
    expect(legacyHashTarget('/study-in-germany/', '#/schools/x?view=1')).toBe('/study-in-germany/schools/x/?view=1');
    expect(legacyHashTarget('/', '#/faq')).toBe('/faq/');
    expect(legacyHashTarget('/', '#/faq/')).toBe('/faq/');
    expect(legacyHashTarget('/study-in-germany/', '#/')).toBe('/study-in-germany/');
    expect(legacyHashTarget('/', '#/faq#safety')).toBe('/faq/#safety');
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

  it('only answers at or above the length threshold get their own page', () => {
    const entry = (n: number): FaqEntry => ({ id: 'x', q: 'q', a: 'あ'.repeat(n) });
    expect(faqHasOwnPage(entry(FAQ_PAGE_MIN_CHARS))).toBe(true);
    expect(faqHasOwnPage(entry(FAQ_PAGE_MIN_CHARS - 1))).toBe(false);
    expect(faqPath(entry(FAQ_PAGE_MIN_CHARS))).toBe('/faq/x/');
    expect(faqPath(entry(FAQ_PAGE_MIN_CHARS - 1))).toBe('/faq/#x');
    // `detail` counts: structured answers are long because of it.
    expect(faqHasOwnPage({ id: 'y', q: 'q', summary: 's', points: ['p'], detail: 'd'.repeat(FAQ_PAGE_MIN_CHARS) })).toBe(true);
  });

  it('long FAQ questions have a routed page and JSON-LD; short ones are not prerendered', () => {
    expect(read('src/App.tsx')).toMatch(/path="\/faq\/:id" element=\{<FaqQuestion \/>\}/);
    const entry = read('src/entry-server.tsx');
    expect(entry).toMatch(/FAQ_ENTRIES\.filter\(faqHasOwnPage\)/);
    expect(entry).toMatch(/faqPages\.map\(\(f\) =>\s*page\(`\/faq\/\$\{f\.id\}`/);
    expect(entry).toMatch(/'@type': 'FAQPage'/);
    expect(read('src/pages/FaqQuestion.tsx')).toMatch(/!faqHasOwnPage\(item\)\) return <NotFound \/>/);
    const faq: { id?: string }[] = JSON.parse(read('src/data/faq.json'));
    expect(faq.every((f) => typeof f.id === 'string' && f.id.length > 0)).toBe(true);
  });

  it('search results link through the one FAQ path function', () => {
    expect(read('src/lib/search.ts')).toMatch(/url: faqPath\(f\)/);
  });

  it('build runs the SEO audit after prerender, and the sitemap carries only real dates', () => {
    expect(JSON.parse(read('package.json')).scripts.build).toMatch(/node scripts\/prerender\.mjs && node scripts\/check-seo\.mjs$/);
    expect(read('scripts/prerender.mjs')).toMatch(/r\.lastmod \? `<lastmod>/);
  });
});
