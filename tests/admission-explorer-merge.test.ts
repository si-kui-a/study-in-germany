import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import QualificationCheck from '../src/pages/QualificationCheck';
import EligibilityPanel from '../src/components/edu/EligibilityPanel';
import { panelOrigin } from '../src/components/edu/RouteExplorer';
import { ORIGINS, assess } from '../src/lib/admission';

describe('one merged route flow', () => {
  it('has a single route section and no separate eligibility section', () => {
    const html = renderToString(createElement(MemoryRouter, null, createElement(QualificationCheck)));
    expect(html).toContain('一、你的入學路線');
    expect(html).not.toContain('學歷符合入學資格嗎');
    expect(html).not.toContain('路線探索');
    // Credit conversion moved up to 二 so the numbering stays continuous.
    expect(html).toContain('二、學分換算');
  });

  it('shows the verdict from assess() for every Taiwan origin inside the panel', () => {
    for (const o of ORIGINS) {
      const html = renderToString(createElement(EligibilityPanel, { origin: o.id }));
      const headline = assess({ origin: o.id, area: 'stem', era: 'from2022', uni: o.id === 'bachelor-ongoing' ? 'ongoing' : 'none', gsat: false, fsp: false }).headline;
      expect(html, o.id).toContain(headline.replace(/&/g, '&amp;'));
    }
  });

  it('shows the conditions panel only for Taiwan origins heading to a bachelor seat or a master after a bachelor', () => {
    expect(panelOrigin('senior-high', 'bachelor-uni')).toBe('senior-high');
    expect(panelOrigin('junior-college-2', 'bachelor-fh')).toBe('junior-college');
    expect(panelOrigin('bachelor-done', 'master')).toBe('bachelor-done');
    expect(panelOrigin('senior-high', 'master')).toBeUndefined();
    expect(panelOrigin('ib', 'bachelor-uni')).toBeUndefined();
    expect(panelOrigin('senior-high', null)).toBeUndefined();
    expect(panelOrigin(null, 'bachelor-uni')).toBeUndefined();
  });

  it('asks the 學測 questions only for 高中 and 高職, and none for a finished bachelor', () => {
    expect(renderToString(createElement(EligibilityPanel, { origin: 'senior-high' }))).toContain('是否考過學測');
    expect(renderToString(createElement(EligibilityPanel, { origin: 'junior-college' }))).not.toContain('是否考過學測');
    expect(renderToString(createElement(EligibilityPanel, { origin: 'bachelor-done' }))).not.toContain('Feststellungsprüfung');
  });
});
