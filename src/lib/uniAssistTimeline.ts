/**
 * uni-assist timing math. Every constant below comes from uni-assist's own pages (checked 2026-12-03):
 * - standard-verfahren: processing "4 bis 6 Wochen"; apply "mindestens 8 Wochen vor dem Ende der Frist"
 * - vpd: a VPD is valid one year after issue, regardless of the semester chosen in My assist
 * The deadline itself is set by each university and is always an input, never a default.
 */
export const LEAD_WEEKS = 8;
export const PROCESSING_WEEKS_MIN = 4;
export const PROCESSING_WEEKS_MAX = 6;
export const VPD_VALID_YEARS = 1;

const DAY_MS = 86_400_000;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Parse a strict YYYY-MM-DD as a UTC midnight timestamp; null when malformed or not a real calendar day. */
export function parseIsoDate(s: string): number | null {
  const m = ISO_DATE.exec(s);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = Date.UTC(y, mo - 1, d);
  const back = new Date(t);
  // Date.UTC rolls 2026-02-31 over to March; reject that instead of silently shifting the day.
  return back.getUTCFullYear() === y && back.getUTCMonth() === mo - 1 && back.getUTCDate() === d ? t : null;
}

export function formatIsoDate(t: number): string {
  return new Date(t).toISOString().slice(0, 10);
}

const addDays = (t: number, days: number) => t + days * DAY_MS;

export interface TimelineResult {
  /** Latest date uni-assist recommends submitting the online application. */
  submitBy: string;
  /** Earliest / latest expected review result if submitted on `submitBy`. */
  resultFrom: string;
  resultTo: string;
  /** True when `today` is already past `submitBy`: the recommended lead time is gone. */
  lateForLead: boolean;
  /** True when `today` is past the deadline itself. */
  pastDeadline: boolean;
}

/** Work back from a university deadline. `today` is injected so tests do not depend on the clock. */
export function planFromDeadline(deadline: string, today: string): TimelineResult | null {
  const dl = parseIsoDate(deadline);
  const now = parseIsoDate(today);
  if (dl === null || now === null) return null;
  const submit = addDays(dl, -LEAD_WEEKS * 7);
  return {
    submitBy: formatIsoDate(submit),
    resultFrom: formatIsoDate(addDays(submit, PROCESSING_WEEKS_MIN * 7)),
    resultTo: formatIsoDate(addDays(submit, PROCESSING_WEEKS_MAX * 7)),
    lateForLead: now > submit,
    pastDeadline: now > dl,
  };
}

/** VPD expiry: the same calendar day one year after issue (29 Feb falls back to 28 Feb). */
export function vpdExpiry(issued: string): string | null {
  const t = parseIsoDate(issued);
  if (t === null) return null;
  const d = new Date(t);
  const y = d.getUTCFullYear() + VPD_VALID_YEARS;
  const mo = d.getUTCMonth();
  const day = d.getUTCDate();
  const lastDay = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
  return formatIsoDate(Date.UTC(y, mo, Math.min(day, lastDay)));
}
