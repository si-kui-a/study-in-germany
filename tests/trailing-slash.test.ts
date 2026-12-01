import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// Canonical URLs end in "/" (GitHub Pages serves /faq/ and 301-redirects /faq).
// scripts/check-seo.mjs catches links in prerendered HTML; this catches the ones
// that never reach it (navigate() calls, signed-in-only links).
const src = fileURLToPath(new URL('../src/', import.meta.url));
const ROUTE_LITERAL = /(to=\{?|to: |navigate\(|url: )(['"`])(\/[^'"`]*)\2/g;

function files(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) files(p, out);
    else if (/\.(ts|tsx)$/.test(name) && !name.includes('.test.')) out.push(p);
  }
  return out;
}

export function missingSlash(path: string): boolean {
  const base = path.split(/[?#]/)[0];
  return base !== '' && !base.endsWith('/');
}

describe('internal links end with a trailing slash', () => {
  it('detects the bad form and accepts the good one', () => {
    expect(missingSlash('/faq')).toBe(true);
    expect(missingSlash('/board?view=mine')).toBe(true);
    expect(missingSlash('/edu/${slug}#step-1')).toBe(true);
    expect(missingSlash('/')).toBe(false);
    expect(missingSlash('/faq/')).toBe(false);
    expect(missingSlash('/faq/#safety')).toBe(false);
    expect(missingSlash('/board/?view=mine')).toBe(false);
  });

  it('every route literal in src has one', () => {
    const bad: string[] = [];
    for (const f of files(src)) {
      if (f.endsWith('App.tsx') || f.endsWith('entry-server.tsx')) continue; // route patterns, not links
      for (const m of readFileSync(f, 'utf8').matchAll(ROUTE_LITERAL)) {
        if (missingSlash(m[3])) bad.push(`${relative(src, f)}: ${m[3]}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
