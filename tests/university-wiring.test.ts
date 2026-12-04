import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

// The page only helps if it is reachable, so each entry point must name the route.
describe('universities page wiring', () => {
  it('registers the route, nav links and prerender entry', () => {
    expect(src('src/App.tsx')).toContain('path="/universities"');
    expect(src('src/components/Header.tsx').match(/to="\/universities\/"/g)?.length).toBe(2);
    expect(src('src/entry-server.tsx')).toContain("page('/universities'");
  });

  it('page links the lookup tools from the single lookup.json source', () => {
    const page = src('src/pages/Universities.tsx');
    expect(page).toContain('recommendations/lookup.json');
    expect(page).toContain('/recommendation/lookup/');
  });

  it('universities sit beside schools as top-level entries, not inside the explore dropdown', () => {
    const header = src('src/components/Header.tsx');
    const top = header.slice(0, header.indexOf('探索 ▾'));
    expect(top).toContain('to="/universities/"');
    expect(top).toContain('to="/schools/"');
    expect(src('src/pages/Home.tsx')).toContain("to: '/universities/'");
    expect(src('src/components/HeroSection.tsx')).toContain('to="/universities/"');
  });

  it('page filters by tuition from the single rule in universityTags', () => {
    const page = src('src/pages/Universities.tsx');
    expect(page).toContain('uniMatches'); // one shared filter rule, no inline copy
    expect(page).toContain("aria: '學費'");
  });

  it('page filters by degree and subject area from the single rules in universityTags', () => {
    const page = src('src/pages/Universities.tsx');
    expect(page).toContain('uniDerive');
    expect(page).toContain("aria: '學位'"); // bachelor, master and doctorate share one select
    expect(page).not.toContain("aria: '學制'"); // replaced by 學位; keeps the two overlapping selects from coming back
    expect(page).not.toContain("aria: '學士碩士'");
    expect(page).toContain("aria: '科系領域'");
    expect(page).toContain('fields_src'); // every area links to its evidence page
  });

  it('page shows subject chips that link to each school department page, falling back to the area chip', () => {
    const page = src('src/pages/Universities.tsx');
    expect(page).toContain('SUBJECT_LABEL');
    expect(page).toContain('u.subjects'); // chip href is the stored department URL, never the bare site
  });

  it('page offers level, teaching-language, Taiwan-partner and uni-assist filters, and no scholarship filter', () => {
    const page = src('src/pages/Universities.tsx');
    for (const a of ['學位', '授課語言', '台灣姊妹校', 'uni-assist']) expect(page).toContain(`aria: '${a}'`);
    expect(page).not.toContain("aria: '獎學金'");
    expect(page).toContain('u.taiwan_partner.url'); // the partner tag links to its evidence page
    expect(page).toContain('u.signals?.[k]');
    expect(page).toContain('x.options.length === 1'); // single-option facets render as a toggle tag
  });

  it('the data build merges the scanned signals into universities.json', () => {
    const py = src('scripts/data-build/build_universities.py');
    expect(py).toContain('"signals": f.get("signals", {})');
    expect(py).toContain('x["uni_assist"] = x["id"] in ua_ids');
    expect(py).toContain('x["taiwan_partner"] = TW_PARTNERS.get(x["id"])');
  });

  it('page hides filter options that would match no school (faceted counts)', () => {
    const page = src('src/pages/Universities.tsx');
    expect(page).toContain('countWith');
    expect(page).toContain('o.n > 0');
  });
});
