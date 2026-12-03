import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import sources from '../src/data/school_sources.json';
import { EVIDENCE_LABELS } from '../src/lib/evidenceLabels';

describe('school evidence labels', () => {
  it('every field with evidence has a Chinese label, so the page never shows a raw key', () => {
    const fields = new Set(Object.values(sources as Record<string, Record<string, unknown>>).flatMap((f) => Object.keys(f)));
    const missing = [...fields].filter((f) => !EVIDENCE_LABELS[f]);
    expect(missing).toEqual([]);
  });

  it('both pages that list evidence links render them through the shared labels', () => {
    for (const f of ['src/components/SchoolDetail.tsx', 'src/pages/DataSources.tsx']) {
      expect(readFileSync(f, 'utf8'), f).toContain('EVIDENCE_LABELS[');
    }
  });
});
