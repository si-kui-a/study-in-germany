import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { VISA_CARDS } from '../src/data/edu/visaCards';
import VisaCardItem from '../src/components/edu/VisaCardItem';
import { DATA_MARKERS } from '../src/components/Icon';

// Emoji render differently per device and look loud; the site uses the Icon component instead.
const EMOJI = /[\u2300-\u23ff\u2600-\u27bf\u2b00-\u2bff\u{1F000}-\u{1FAFF}\ufe0f]/u;
const ALLOWED = new Set(['src/components/edu/ConfidenceBadge.tsx']); // plain check glyph in a confidence badge

function walk(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.tsx?$/.test(n)) out.push(p.split('\\').join('/'));
  }
  return out;
}

describe('site icons', () => {
  it('no emoji in code or data (comments excluded)', () => {
    const bad: string[] = [];
    for (const f of walk('src')) {
      if (ALLOWED.has(f)) continue;
      readFileSync(f, 'utf8').split('\n').forEach((l, i) => {
        const s = l.trim();
        if (EMOJI.test(l) && !/^(\*|\/\/|\/\*|\{\/\*)/.test(s)) bad.push(`${f}:${i + 1}`);
      });
    }
    expect(bad).toEqual([]);
  });

  it('data markers never reach the page as raw text', () => {
    for (const card of VISA_CARDS) {
      const html = renderToStaticMarkup(createElement(VisaCardItem as any, { card }));
      for (const m of DATA_MARKERS) expect(html).not.toContain(m);
    }
  });
});
