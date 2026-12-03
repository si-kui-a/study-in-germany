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

  it('a standalone school keeps its own canonical', () => {
    const solo = meta.find((m) => m.path === '/schools/goethe-berlin');
    expect(chainOfSchool('goethe-berlin')).toBeUndefined();
    expect(solo?.canonicalPath).toBeUndefined();
  });

  it('the chain page renders every branch city', () => {
    const g = CHAIN_GROUPS[0];
    const html = render(`/chains/${g.slug}`, '/');
    for (const s of g.branches) expect(html).toContain(`/schools/${s.id}/`);
  });
});
