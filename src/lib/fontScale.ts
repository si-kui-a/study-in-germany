// User-chosen text size: scales the root font-size, so every rem-based Tailwind size follows.
export const FONT_SCALE_KEY = 'sig:font-scale';
export const FONT_SCALE_MIN = 85;
export const FONT_SCALE_MAX = 150;
export const FONT_SCALE_STEP = 5;
export const FONT_SCALE_DEFAULT = 100;

/** Any input (string from storage, number from a slider) → a whole percent inside the allowed range. */
export function clampFontScale(v: unknown): number {
  const n = typeof v === 'number' ? v : Number.parseFloat(String(v));
  if (!Number.isFinite(n)) return FONT_SCALE_DEFAULT;
  const stepped = Math.round(n / FONT_SCALE_STEP) * FONT_SCALE_STEP;
  return Math.min(FONT_SCALE_MAX, Math.max(FONT_SCALE_MIN, stepped));
}

export function readFontScale(): number {
  if (typeof window === 'undefined') return FONT_SCALE_DEFAULT;
  try {
    return clampFontScale(window.localStorage.getItem(FONT_SCALE_KEY));
  } catch {
    return FONT_SCALE_DEFAULT;
  }
}

export function applyFontScale(scale: number): void {
  const root = document.documentElement;
  if (scale === FONT_SCALE_DEFAULT) root.style.removeProperty('font-size');
  else root.style.fontSize = `${scale}%`;
}

export function saveFontScale(scale: number): void {
  try {
    window.localStorage.setItem(FONT_SCALE_KEY, String(scale));
  } catch {
    /* private mode: the size still applies for this visit */
  }
}
