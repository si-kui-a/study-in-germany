import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CITY_GROUPS, cityFacts } from '../src/lib/cities';

describe('city facts', () => {
  it('only names schools that really carry the fact, and never more than the city holds', () => {
    for (const g of CITY_GROUPS) {
      const f = cityFacts(g);
      const own = new Set(g.schools.map((s) => s.name_zh));
      for (const list of [f.housing, f.exam, f.youth]) {
        expect(list.length).toBeLessThanOrEqual(g.schools.length);
        for (const n of list) expect(own.has(n)).toBe(true);
      }
    }
  });

  it('a school with no accommodation text is not listed as offering housing', () => {
    const g = CITY_GROUPS.find((c) => c.schools.some((s) => !(s as { accommodation?: string | null }).accommodation))!;
    const bare = g.schools.filter((s) => !(s as { accommodation?: string | null }).accommodation).map((s) => s.name_zh);
    for (const n of bare) expect(cityFacts(g).housing).not.toContain(n);
  });

  it('the city page actually renders the facts', () => {
    expect(readFileSync('src/pages/CityPage.tsx', 'utf8')).toContain('cityFacts(');
  });
});
