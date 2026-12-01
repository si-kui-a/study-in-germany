import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// Site-wide sans-serif (owner, 2026-12-01; reverts the S1 serif subset #92).
// A stray `font-serif` class falls back to Tailwind's ui-serif/Georgia stack.
const root = new URL('../', import.meta.url);
const read = (p: string) => readFileSync(new URL(p, root), 'utf8');

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? sources(p) : /\.(tsx?|css)$/.test(name) ? [p] : [];
  });
}

describe('sans-serif font', () => {
  it('sets the sans stack on body and loads no third-party font host', () => {
    const css = read('src/index.css');
    expect(css).toMatch(/--font-sans:[^;]*sans-serif;/);
    expect(css).toMatch(/body\s*\{[^}]*font-sans/);
    expect(css + read('index.html')).not.toMatch(/fonts\.(googleapis|gstatic)\.com/);
  });

  it('uses no serif class or serif font variable anywhere in src', () => {
    // fileURLToPath, not .pathname: pathname stays percent-encoded, so a CJK checkout path never exists.
    const src = fileURLToPath(new URL('src/', root));
    const hits = sources(src).filter((f) => /\bfont-serif\b|--font-serif/.test(readFileSync(f, 'utf8')));
    expect(hits).toEqual([]);
  });
});
