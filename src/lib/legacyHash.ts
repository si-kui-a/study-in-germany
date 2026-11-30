/**
 * The site used HashRouter until 2026-12 (…/study-in-germany/#/schools/x).
 * Shared and indexed links still carry that form, so translate them to the
 * path URL. In-page anchors such as #main-content are left alone.
 */
export function legacyHashTarget(base: string, hash: string): string | null {
  if (!hash.startsWith('#/')) return null;
  return base.replace(/\/$/, '') + hash.slice(1);
}
