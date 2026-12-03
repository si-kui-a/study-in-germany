import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { render, routeMeta } from '../src/entry-server';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('school facts from official sites', () => {
  it('per-school JSON-LD carries the evidenced address and minimum age', () => {
    const meta = routeMeta('https://example.test').find((m) => m.path === '/schools/humboldt-institut-lindenberg');
    const ld = meta?.jsonLd as { address: Record<string, string>; audience?: { suggestedMinAge: number } };
    expect(ld.address.postalCode).toBe('88161');
    expect(ld.audience?.suggestedMinAge).toBe(10);
  });

  it('a school without evidence gets no audience and no street', () => {
    const meta = routeMeta('https://example.test').find((m) => m.path === '/schools/sprachschule-aktiv-essen');
    const ld = meta?.jsonLd as { address: Record<string, string>; audience?: unknown };
    expect(ld.audience).toBeUndefined();
    expect(ld.address.streetAddress).toBeUndefined();
  });

  it('school page says 查無 instead of guessing a missing field', () => {
    expect(read('src/components/SchoolDetail.tsx')).toMatch(/查無（官網未明列或尚未核對）/);
  });

  it('a school with no stated minimum age is shown as age-unrestricted (owner rule)', () => {
    expect(read('src/components/SchoolDetail.tsx')).toMatch(/年齡不限（官網未特別標示）/);
  });

  it('visa guide does not present 18 hours/week as statute', () => {
    const src = read('src/data/edu/visa.ts');
    expect(src).not.toMatch(/每週 ≥ 18 小時/);
    expect(src).toMatch(/法條未訂時數/);
  });
});

describe('city pages and data-sources page', () => {
  const metas = routeMeta('https://example.test');
  it('every city with 2+ schools is prerendered with an ItemList of its schools', () => {
    const berlin = metas.find((m) => m.path === '/cities/berlin');
    const ld = berlin?.jsonLd as { itemListElement: unknown[] };
    expect(ld.itemListElement.length).toBeGreaterThanOrEqual(2);
    expect(metas.find((m) => m.path === '/cities/hamburg')).toBeDefined();
  });
  it('/data-sources is in the route list with a lastmod', () => {
    expect(metas.find((m) => m.path === '/data-sources')?.lastmod).toMatch(/^\d{4}-\d{2}/);
  });
  it('freshness check also watches verified_at', () => {
    expect(read('scripts/check-content-freshness.mjs')).toMatch(/verified_at/);
  });
});

describe('new pages are wired in and render', () => {
  it('city page renders its schools and the visa-hours disclaimer link', () => {
    const html = render('/cities/berlin', '/study-in-germany/');
    expect(html).toContain('柏林');
    expect(html).toContain('/faq/#language-visa-weekly-hours');
  });
  it('data-sources page renders the unlabeled-age rule', () => {
    expect(render('/data-sources', '/study-in-germany/')).toContain('年齡');
  });
  it('footer, schools list and App link to the new pages', () => {
    expect(read('src/components/Footer.tsx')).toMatch(/\/data-sources\//);
    expect(read('src/pages/Schools.tsx')).toMatch(/\/cities\//);
    expect(read('src/App.tsx')).toMatch(/\/cities\/:key/);
  });
  it('indexnow only sends with --send', () => {
    expect(read('scripts/indexnow.mjs')).toMatch(/includes\('--send'\)/);
  });
});
