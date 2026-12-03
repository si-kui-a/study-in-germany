import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { routeMeta } from '../src/entry-server';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('school facts from official sites', () => {
  it('per-school JSON-LD carries the evidenced address and minimum age', () => {
    const meta = routeMeta('https://example.test').find((m) => m.path === '/schools/humboldt-institut-lindenberg');
    const ld = meta?.jsonLd as { address: Record<string, string>; audience?: { suggestedMinAge: number } };
    expect(ld.address.postalCode).toBe('88161');
    expect(ld.audience?.suggestedMinAge).toBe(10);
  });

  it('a school without evidence gets no audience and no street', () => {
    const meta = routeMeta('https://example.test').find((m) => m.path === '/schools/alpha-aktiv-heidelberg');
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
