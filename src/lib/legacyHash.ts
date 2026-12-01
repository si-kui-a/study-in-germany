/**
 * The site used HashRouter until 2026-12 (…/study-in-germany/#/schools/x).
 * Shared and indexed links still carry that form, so translate them to the
 * path URL. In-page anchors such as #main-content are left alone.
 */
export function legacyHashTarget(base: string, hash: string): string | null {
  if (!hash.startsWith('#/')) return null;
  // Land on the canonical trailing-slash form (/faq/), not /faq.
  const target = hash.slice(1);
  const cut = target.search(/[?#]/);
  const path = cut < 0 ? target : target.slice(0, cut);
  const rest = cut < 0 ? '' : target.slice(cut);
  const slashed = path.endsWith('/') ? path : `${path}/`;
  return base.replace(/\/$/, '') + slashed + rest;
}
