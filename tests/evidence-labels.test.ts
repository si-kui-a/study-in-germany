import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import sources from '../src/data/school_sources.json';
import { EVIDENCE_LABELS, evidenceLinks, type FieldEvidence } from '../src/lib/evidenceLabels';

describe('school evidence labels', () => {
  it('every field with evidence has a Chinese label, so the page never shows a raw key', () => {
    const fields = new Set(Object.values(sources as Record<string, Record<string, unknown>>).flatMap((f) => Object.keys(f)));
    const missing = [...fields].filter((f) => !EVIDENCE_LABELS[f]);
    expect(missing).toEqual([]);
  });

  it('both pages that list evidence links render them through the shared helper', () => {
    for (const f of ['src/components/SchoolDetail.tsx', 'src/pages/DataSources.tsx']) {
      expect(readFileSync(f, 'utf8'), f).toContain('evidenceLinks(');
    }
  });

  it('a field with several evidence pages yields one link per page, each told apart by its label', () => {
    const ev = { url: 'https://a.example/', fetched: '2026-12-03', quote: 'q' };
    const links = evidenceLinks({
      accreditation: [{ ...ev, label: 'telc' }, { ...ev, url: 'https://a.example/t', label: 'TestDaF' }],
      address: ev,
    } as Record<string, FieldEvidence>);
    expect(links.map((l) => l.text)).toEqual(['考試（考場）：telc', '考試（考場）：TestDaF', '地址']);
    expect(new Set(links.map((l) => l.key)).size).toBe(3);
  });

  it('KAPITO links both its telc and its TestDaF exam page', () => {
    const urls = evidenceLinks((sources as Record<string, Record<string, FieldEvidence>>)['kapito-muenster']).map((l) => l.url);
    expect(urls).toContain('https://www.kapito.com/telc-pruefungen/');
    expect(urls).toContain('https://www.kapito.com/testdaf-pruefungen/');
  });
});
