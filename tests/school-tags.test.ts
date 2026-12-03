import { describe, expect, it } from 'vitest';
import schools from '../src/data/schools.json';
import { filterTagIds, schoolTagIds, schoolTags, TAG_RULES } from '../src/lib/schoolTags';

const ids = (s: object) => schoolTagIds(s as never);

describe('school tags', () => {
  it('a non-official exam centre is not tagged as an exam centre', () => {
    const s = { note: '僅提供 telc/Goethe 備考課程，非官方考場。' };
    expect(ids(s)).toContain('telc');
    expect(ids(s)).toContain('goethe');
    expect(ids(s)).not.toContain('exam-centre');
  });

  it('reads accreditation lists and housing text', () => {
    const s = { accreditation: ['TestDaF考場'], accommodation: '提供寄宿家庭與宿舍安排資源' };
    expect(ids(s)).toEqual(expect.arrayContaining(['testdaf', 'exam-centre', 'host-family', 'dorm']));
  });

  it('online needs a course word, not a bare mention of 線上', () => {
    expect(ids({ note: '線上評價很多' })).not.toContain('online');
    expect(ids({ note: '提供實體與線上課程' })).toContain('online');
  });

  it('age tags only use evidenced age_group; no field means no age tag', () => {
    expect(ids({ note: '歡迎青少年' })).not.toContain('age-teen');
    expect(ids({ age_group: ['child', 'teen'] })).toEqual(expect.arrayContaining(['age-child', 'age-teen']));
    expect(ids({ age_group: ['adult'] })).not.toContain('age-teen');
  });

  it('a school with no age label matches every age filter but shows no age tag on its card', () => {
    expect(ids({ note: 'x' })).not.toContain('age-teen');
    expect(filterTagIds({ note: 'x' } as never)).toEqual(
      expect.arrayContaining(['age-adult', 'age-teen', 'age-child']),
    );
    expect(filterTagIds({ age_group: ['adult'] } as never)).not.toContain('age-teen');
  });

  it('housing has one row: the any-housing chip is filter-only', () => {
    expect(ids({ accommodation: '提供宿舍' })).toEqual(expect.arrayContaining(['housing-any', 'dorm']));
    expect(ids({ note: 'x' })).not.toContain('housing-any');
    expect(schoolTags({ accommodation: '提供宿舍' } as never).map((r) => r.id)).not.toContain('housing-any');
  });

  it('every tag covers enough real schools to be a useful filter', () => {
    for (const rule of TAG_RULES.filter((r) => r.group !== 'age')) {
      const n = (schools as object[]).filter((s) => rule.test(s as never)).length;
      expect(n, `${rule.id} covers ${n} schools`).toBeGreaterThanOrEqual(7);
    }
  });
});

// The list page and cards must actually use the tags (wiring check on source).
import { readFileSync } from 'node:fs';
describe('school tags wiring', () => {
  it('Schools page filters by selected tags with AND semantics', () => {
    const src = readFileSync(new URL('../src/pages/Schools.tsx', import.meta.url), 'utf8');
    expect(src).toMatch(/filterTagIds\(s as any\)/);
    expect(src).toMatch(/selectedTags\.every\(/);
    expect(src).not.toMatch(/accommodationFilter/);
    expect(src).toMatch(/aria-pressed=\{props\.on\}/);
  });
  it('school and university filter bars share one FilterChip', () => {
    const chip = readFileSync(new URL('../src/components/FilterChip.tsx', import.meta.url), 'utf8');
    expect(chip).toMatch(/aria-pressed=\{props\.on\}/);
    for (const page of ['Schools', 'Universities']) {
      const src = readFileSync(new URL(`../src/pages/${page}.tsx`, import.meta.url), 'utf8');
      expect(src, page).toMatch(/from '\.\.\/components\/FilterChip'/);
      expect(src, page).not.toMatch(/aria-pressed/);
    }
  });
  it('school cards render their tags', () => {
    const src = readFileSync(new URL('../src/components/SchoolList.tsx', import.meta.url), 'utf8');
    expect(src).toMatch(/schoolTags\(s as any\)\.map/);
  });
});
