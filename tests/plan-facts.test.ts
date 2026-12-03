import { describe, expect, it } from 'vitest';
import { isPlanFactStale, planFactAgeDays, PLAN_FACT_STALE_DAYS } from '../src/lib/planFacts';
import type { PlanFact } from '../src/lib/recommendation';

const fact = (verified_at: string): PlanFact => ({
  label: '月費', value: '9 歐元', source_url: 'https://example.com/', source_type: 'official', verified_at,
});

describe('plan fact staleness', () => {
  const now = new Date('2026-12-03T12:00:00Z');

  it('counts whole days since the writing date', () => {
    expect(planFactAgeDays(fact('2026-12-03'), now)).toBe(0);
    expect(planFactAgeDays(fact('2026-10-19'), now)).toBe(45);
  });

  it('keeps a fact visible on the last allowed day and hides it the day after', () => {
    expect(PLAN_FACT_STALE_DAYS).toBe(45);
    expect(isPlanFactStale(fact('2026-10-19'), now)).toBe(false);
    expect(isPlanFactStale(fact('2026-10-18'), now)).toBe(true);
  });
});
