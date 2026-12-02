import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import universities from '../src/data/universities.json';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const selfZh = JSON.parse(read('scripts/data-build/universities_zh.json')) as Record<string, string>;

describe('university Chinese names', () => {
  it('every school has a Chinese name with a known source', () => {
    for (const u of universities) {
      expect(u.name_zh, u.id).toBeTruthy();
      expect(['wikidata', 'self'], u.id).toContain(u.name_zh_src);
    }
  });

  it('self-translated names match the file the build script merges, so a rebuild keeps them', () => {
    for (const u of universities.filter((x) => x.name_zh_src === 'self')) expect(selfZh[u.id], u.id).toBe(u.name_zh);
    expect(read('scripts/data-build/build_universities.py')).toContain('SELF_ZH.get(sid)');
  });

  it('the page labels self-translated names as unofficial', () => {
    expect(read('src/pages/Universities.tsx')).toMatch(/name_zh_src === 'self'[\s\S]{0,200}自譯/);
    expect(read('src/lib/universityTags.ts')).toContain('name_zh_src');
  });
});
