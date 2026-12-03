/**
 * Taiwan credit <-> ECTS estimate. The only fixed number is the European Commission's definition
 * "60 ECTS credits are the equivalent of a full year of study" (checked 2026-12-03). The factor is
 * therefore derived from how many credits the user's OWN school counts as a normal study year, so no
 * unsourced "1 學分 = x LP" constant is baked in. German universities decide recognition themselves.
 */
export const ECTS_PER_STUDY_YEAR = 60;

/** Positive finite number from a form field, else null (empty, 0, negative, NaN, Infinity all rejected). */
export function positive(s: string): number | null {
  const n = Number(s);
  return s.trim() !== '' && Number.isFinite(n) && n > 0 ? n : null;
}

/** ECTS per one local credit, given the local credits of a normal study year. */
export function ectsPerLocalCredit(localCreditsPerYear: number): number {
  return ECTS_PER_STUDY_YEAR / localCreditsPerYear;
}

export interface Conversion {
  factor: number;
  ects: number;
}

export function localToEcts(localCredits: number, localCreditsPerYear: number): Conversion {
  const factor = ectsPerLocalCredit(localCreditsPerYear);
  return { factor, ects: localCredits * factor };
}

/** One decimal, trailing ".0" dropped, so 60/32=1.875 shows as 1.9 and 2 shows as 2. */
export const fmt = (n: number) => String(Math.round(n * 10) / 10);
