import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { clampFontScale, FONT_SCALE_KEY, FONT_SCALE_MAX, FONT_SCALE_MIN } from '../src/lib/fontScale';

describe('clampFontScale', () => {
  it('keeps in-range steps', () => expect(clampFontScale(120)).toBe(120));
  it('snaps to the step', () => expect(clampFontScale('112')).toBe(110));
  it('clamps both ends', () => {
    expect(clampFontScale(10)).toBe(85);
    expect(clampFontScale(999)).toBe(150);
  });
  it('falls back to 100 on junk or empty', () => {
    expect(clampFontScale(null)).toBe(100);
    expect(clampFontScale('abc')).toBe(100);
  });
});

// The control only helps if the header mounts it and the page restores the saved size before paint.
describe('font scale wiring', () => {
  const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  it('header mounts the control', () => {
    expect(src('src/components/Header.tsx')).toContain('<FontScaleControl />');
  });
  it('index.html restores the saved size from the same key and range', () => {
    const html = src('index.html');
    expect(html).toContain(FONT_SCALE_KEY);
    expect(html).toContain(`f>=${FONT_SCALE_MIN}&&f<=${FONT_SCALE_MAX}`);
  });
});
