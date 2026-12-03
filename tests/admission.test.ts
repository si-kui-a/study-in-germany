import { describe, expect, it } from 'vitest';
import { ORIGINS, assess } from '../src/lib/admission';

describe('assess', () => {
  it('covers every origin with steps and a verdict', () => {
    for (const o of ORIGINS) {
      const r = assess(o.id, 'stem', 'from2022');
      expect(r.steps.length).toBeGreaterThan(0);
      expect(r.headline).not.toBe('');
    }
  });
  it('shows both DAAD and Goethe wording for 2022+ senior high', () => {
    const r = assess('senior-high', 'humanities', 'from2022');
    expect(r.steps[0]).toContain('社會、國文、英文');
    expect(r.steps[0]).toContain('Goethe');
  });
  it('uses the 53 threshold only up to 2021', () => {
    expect(assess('senior-high', 'stem', 'upto2021').steps[0]).toContain('53');
    expect(assess('senior-high', 'stem', 'from2022').steps[0]).not.toContain('53');
  });
  it('marks 二專 as a guess and 分科 as unverified', () => {
    expect(assess('junior-college', 'stem', 'from2022').caveats.join()).toContain('推測');
    expect(assess('senior-high', 'stem', 'from2022').caveats.join()).toContain('查無');
  });
});
