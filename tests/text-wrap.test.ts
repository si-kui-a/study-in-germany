import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Chinese text must not leave a one- or two-character last line (owner, 2026-12-03).
// Measured in Chrome 147: `text-wrap: pretty` moves "受理。" together; `word-break: auto-phrase`
// does nothing for Traditional Chinese (Japanese only), so it is deliberately not used.
const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');

describe('text wrapping', () => {
  it('balances headings and uses pretty wrapping for prose, lists and summaries', () => {
    expect(css).toMatch(/h1,\s*h2,\s*h3\s*\{[^}]*text-wrap:\s*balance/);
    const prose = css.match(/(?:^|\n)p,\s*li,[^{]*\{[^}]*text-wrap:\s*pretty/);
    expect(prose?.[0]).toMatch(/summary/);
    // dd holds short values (€1,500／學期); pretty wrapping split them into two lines on 320px (V4 14 -> 55)
    expect(prose?.[0]).not.toMatch(/\bdd\b/);
  });
});
