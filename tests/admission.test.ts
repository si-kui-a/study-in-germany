import { describe, expect, it } from 'vitest';
import { ORIGINS, assess, parseGrade, scoreCheck, type Situation } from '../src/lib/admission';

const base: Situation = { origin: 'senior-high', area: 'stem', era: 'from2022', uni: 'none', gsat: true, fsp: false };
const sit = (o: Partial<Situation>) => assess({ ...base, ...o });

describe('assess', () => {
  it('covers every origin with steps and a verdict', () => {
    for (const o of ORIGINS) {
      const r = sit({ origin: o.id });
      expect(r.steps.length).toBeGreaterThan(0);
      expect(r.headline).not.toBe('');
    }
  });
  it('shows both DAAD and Goethe wording for 2022+ senior high', () => {
    const r = sit({ area: 'humanities' });
    expect(r.steps[0]).toContain('社會、國文、英文');
    expect(r.steps[0]).toContain('Goethe');
  });
  it('uses the 53 threshold only up to 2021', () => {
    expect(sit({ era: 'upto2021' }).steps[0]).toContain('53');
    expect(sit({}).steps[0]).not.toContain('53');
  });
  it('marks 二專 as a guess and 分科 as unverified', () => {
    expect(sit({ origin: 'junior-college' }).caveats.join()).toContain('推測');
    expect(sit({}).caveats.join()).toContain('查無');
  });
  it('never ends a non-master origin at a bare no: every state has steps leading to a seat', () => {
    for (const o of ORIGINS) for (const uni of ['none', 'ongoing', 'year-done'] as const) for (const gsat of [true, false]) for (const fsp of [true, false]) {
      const r = sit({ origin: o.id, uni, gsat, fsp });
      expect(r.steps.length).toBeGreaterThan(1);
    }
  });
  it('lays out the vocational route and keeps both source wordings', () => {
    const r = sit({ origin: 'vocational', gsat: false });
    expect(r.verdict).toBe('bridge');
    expect(r.steps.join()).toContain('Feststellungsprüfung');
    expect(r.steps.join()).toContain('兩個學年');
  });
  it('vocational with a finished university year goes to Studienkolleg, not back to start', () => {
    expect(sit({ origin: 'vocational', uni: 'year-done' }).steps.join()).toContain('Studienkolleg');
  });
  it('passed FSP is a direct route; vocational 學測 is stated as not found', () => {
    expect(sit({ origin: 'vocational', fsp: true }).verdict).toBe('direct');
    expect(sit({ origin: 'vocational', gsat: true }).caveats.join()).toContain('查無');
  });
  it('senior high without 學測 offers retake, prep or university-year routes', () => {
    const r = sit({ gsat: false });
    expect(r.steps).toHaveLength(3);
  });
  it('parseGrade accepts whole 0-15 only', () => {
    expect(parseGrade('12')).toBe(12);
    expect(parseGrade('0')).toBe(0);
    for (const bad of ['', ' ', '16', '-1', '7.5', 'abc']) expect(parseGrade(bad)).toBeUndefined();
  });
  it('up to 2021: five-subject total against 53', () => {
    const ok = scoreCheck({ chinese: 11, english: 11, mathA: 11, social: 10, science: 10 }, 'stem', 'upto2021');
    expect(ok[0]).toContain('53：達標');
    const low = scoreCheck({ chinese: 10, english: 10, mathA: 10, social: 10, science: 10 }, 'stem', 'upto2021');
    expect(low[0]).toContain('差 3');
    expect(scoreCheck({ chinese: 15 }, 'stem', 'upto2021')[0]).toContain('補齊');
  });
  it('from 2022: names missing subjects and takes top four for Goethe, marked as a guess', () => {
    const r = scoreCheck({ chinese: 12, mathA: 10 }, 'stem', 'from2022');
    expect(r[0]).toContain('自然');
    const full = scoreCheck({ chinese: 10, english: 10, mathA: 10, social: 10, science: 5 }, 'stem', 'from2022');
    expect(full[1]).toContain('40');
    expect(full[1]).toContain('達標');
    expect(full[1]).toContain('推測');
  });
  it('empty scores give a prompt, not a verdict', () => {
    expect(scoreCheck({}, 'stem', 'from2022')).toHaveLength(1);
  });
});
