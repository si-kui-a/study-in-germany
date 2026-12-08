import { describe, expect, it } from 'vitest';
import { CHAIN_GROUPS, chainOfSchool } from '../src/lib/chains';
import { render, routeMeta } from '../src/entry-server';

describe('chain pages', () => {
  const meta = routeMeta('https://example.test/');

  it('every chain has 2+ branches and no school belongs to two chains', () => {
    const seen = new Set<string>();
    for (const g of CHAIN_GROUPS) {
      expect(g.branches.length).toBeGreaterThanOrEqual(2);
      for (const s of g.branches) {
        expect(seen.has(s.id)).toBe(false);
        seen.add(s.id);
      }
    }
  });

  it('a chain page exists and each branch page defers to it', () => {
    for (const g of CHAIN_GROUPS) {
      expect(meta.some((m) => m.path === `/chains/${g.slug}` && !m.canonicalPath)).toBe(true);
      for (const s of g.branches) {
        expect(meta.find((m) => m.path === `/schools/${s.id}`)?.canonicalPath).toBe(`/chains/${g.slug}`);
      }
    }
  });

  it('Goethe, inlingua, Humboldt and did branches fold into one chain page each', () => {
    for (const [slug, id] of [['goethe', 'goethe-berlin'], ['inlingua', 'inlingua-berlin'], ['humboldt-institut', 'humboldt-institut-lindenberg'], ['did', 'did-frankfurt'], ['did', 'did-berlin']]) {
      expect(chainOfSchool(id)?.slug, id).toBe(slug);
      expect(meta.find((m) => m.path === `/schools/${id}`)?.canonicalPath, id).toBe(`/chains/${slug}`);
    }
  });

  it('a standalone school keeps its own canonical', () => {
    const solo = meta.find((m) => m.path === '/schools/fu-sprachenzentrum');
    expect(chainOfSchool('fu-sprachenzentrum')).toBeUndefined();
    expect(solo?.canonicalPath).toBeUndefined();
  });

  it('the schools hub links every chain page directly (sitemap lists chains, not branches)', () => {
    const html = render('/schools', '/');
    for (const g of CHAIN_GROUPS) expect(html).toContain(`/chains/${g.slug}/`);
  });

  it('the chain page renders every branch city', () => {
    const g = CHAIN_GROUPS[0];
    const html = render(`/chains/${g.slug}`, '/');
    for (const s of g.branches) expect(html).toContain(`/schools/${s.id}/`);
  });
});
