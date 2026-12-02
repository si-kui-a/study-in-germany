import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// docs/視覺規範.md 第三節：文字色在各背景上要 >= 4.5:1（WCAG AA）。
const css = readFileSync('src/index.css', 'utf8');

function block(selector: string): Record<string, number[]> {
  const start = css.indexOf(selector + ' {');
  const body = css.slice(start, css.indexOf('}', start));
  const out: Record<string, number[]> = {};
  for (const m of body.matchAll(/--([a-z-]+):\s*(\d+) (\d+) (\d+);/g)) {
    out[m[1]] = [Number(m[2]), Number(m[3]), Number(m[4])];
  }
  return out;
}

function lum(c: number[]): number {
  const [r, g, b] = c.map((v) => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a: number[], b: number[]): number {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const TEXT = ['content-primary', 'content-secondary', 'content-muted', 'brand-gold-hover', 'state-danger', 'state-success'];
const SURFACES = ['surface-canvas', 'surface-card', 'surface-hover', 'surface-section'];

describe.each([[':root'], ['.dark']])('%s text contrast', (sel) => {
  const t = block(sel);
  for (const fg of TEXT) {
    for (const bg of SURFACES) {
      it(`${fg} on ${bg} >= 4.5`, () => {
        expect(ratio(t[fg], t[bg])).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
});

// 文字不用 brand-gold（淺色底約 2.3:1）；hover 前綴與透明度寫法（/60）屬裝飾，不在此限。
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|ts)$/.test(p) ? [p] : [];
  });
}

describe('gold text', () => {
  it('no bare text-brand-gold in src', () => {
    const bad = walk('src').filter((f) => /(^|[^-:\w])text-brand-gold(?![-\w/])/.test(readFileSync(f, 'utf8')));
    expect(bad).toEqual([]);
  });
});

describe('layout fixes', () => {
  it('hero title scales with viewport', () => {
    expect(readFileSync('src/components/HeroSection.tsx', 'utf8')).toContain('clamp(');
  });
  it('workflow timeline cells wide enough for step titles', () => {
    expect(readFileSync('src/components/edu/WorkflowTimeline.tsx', 'utf8')).toContain('w-36');
  });
});

describe('touch targets', () => {
  const files = [
    'src/components/edu/WorkflowCard.tsx',
    'src/pages/EduTopic.tsx',
    'src/pages/Faq.tsx',
    'src/pages/RecommendationCategory.tsx',
    'src/pages/Schools.tsx',
    'src/pages/Universities.tsx',
  ];
  it.each(files)('%s chip/trigger buttons carry min-h-11', (f) => {
    expect(readFileSync(f, 'utf8')).toContain('min-h-11');
  });
  it('timeline step button is 44px with a smaller inner dot', () => {
    expect(readFileSync('src/components/edu/WorkflowTimeline.tsx', 'utf8')).toContain('w-11 h-11');
  });
});
