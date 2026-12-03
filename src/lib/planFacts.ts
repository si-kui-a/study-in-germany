/**
 * Single owner of the plan/price facts rules (data in src/data/planFactRules.json,
 * also read by scripts/check-content-data.mjs). A fact carries its own writing
 * date and source; once it is older than staleDays the page hides the figure and
 * only points to the official site, so an old price is never shown as current.
 */
import rules from '../data/planFactRules.json';
import type { PlanFact } from './recommendation';

export const PLAN_FACT_STALE_DAYS: number = rules.staleDays;

export function planFactAgeDays(fact: PlanFact, now: Date): number {
  const written = new Date(`${fact.verified_at}T00:00:00Z`).getTime();
  return Math.floor((now.getTime() - written) / 86_400_000);
}

export function isPlanFactStale(fact: PlanFact, now: Date): boolean {
  return planFactAgeDays(fact, now) > PLAN_FACT_STALE_DAYS;
}
