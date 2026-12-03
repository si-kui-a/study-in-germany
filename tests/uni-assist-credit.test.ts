import { describe, expect, it } from 'vitest';
import { formatIsoDate, parseIsoDate, planFromDeadline, vpdExpiry } from '../src/lib/uniAssistTimeline';
import { applicationWorkflow } from '../src/data/edu/application';
import { fmt, localToEcts, positive } from '../src/lib/creditConversion';

describe('uni-assist timeline', () => {
  it('works back 8 weeks and adds a 4-6 week result window', () => {
    const r = planFromDeadline('2027-07-15', '2026-12-03')!;
    expect(r.submitBy).toBe('2027-05-20');
    expect(r.resultFrom).toBe('2027-06-17');
    expect(r.resultTo).toBe('2027-07-01');
    expect(r.lateForLead).toBe(false);
    expect(r.pastDeadline).toBe(false);
  });

  it('flags a lost lead time and a passed deadline separately', () => {
    expect(planFromDeadline('2027-07-15', '2027-06-01')).toMatchObject({ lateForLead: true, pastDeadline: false });
    expect(planFromDeadline('2027-07-15', '2027-07-16')).toMatchObject({ lateForLead: true, pastDeadline: true });
    // Submitting exactly on the recommended day is still on time.
    expect(planFromDeadline('2027-07-15', '2027-05-20')!.lateForLead).toBe(false);
  });

  it('rejects malformed or impossible dates instead of rolling them over', () => {
    expect(parseIsoDate('2027-02-31')).toBeNull();
    expect(parseIsoDate('2027-7-15')).toBeNull();
    expect(parseIsoDate('')).toBeNull();
    expect(planFromDeadline('nope', '2026-12-03')).toBeNull();
    expect(planFromDeadline('2027-07-15', '')).toBeNull();
  });

  it('is not shifted by the local time zone', () => {
    expect(formatIsoDate(parseIsoDate('2027-01-01')!)).toBe('2027-01-01');
  });

  it('expires a VPD one year after issue, with 29 Feb falling back to 28 Feb', () => {
    expect(vpdExpiry('2026-12-03')).toBe('2027-12-03');
    expect(vpdExpiry('2028-02-29')).toBe('2029-02-28');
    expect(vpdExpiry('2026-13-01')).toBeNull();
  });
});

describe('credit conversion', () => {
  it('derives the factor from 60 ECTS per study year and the school own yearly credits', () => {
    expect(localToEcts(32, 32)).toEqual({ factor: 1.875, ects: 60 });
    expect(localToEcts(10, 30).ects).toBeCloseTo(20);
  });

  it('accepts only positive finite numbers from form fields', () => {
    expect(positive('32')).toBe(32);
    expect(positive('0')).toBeNull();
    expect(positive('-3')).toBeNull();
    expect(positive('')).toBeNull();
    expect(positive('  ')).toBeNull();
    expect(positive('abc')).toBeNull();
    expect(positive('Infinity')).toBeNull();
  });

  it('formats to one decimal without a trailing .0', () => {
    expect(fmt(1.875)).toBe('1.9');
    expect(fmt(2)).toBe('2');
    expect(fmt(60)).toBe('60');
  });
});

describe('application guide uni-assist facts', () => {
  const text = JSON.stringify(applicationWorkflow);

  it('does not tell applicants to mail physical copies (uni-assist is fully digital)', () => {
    expect(text).not.toContain('實體副本');
    expect(text).not.toContain('實體件');
  });

  it('states no fixed mid-July / mid-January deadline; deadlines are set by each school', () => {
    expect(text).not.toContain('7 月中');
    expect(text).not.toContain('1 月中');
  });

  it('gives the two-tier fee, not a single flat price', () => {
    expect(text).toContain('€75');
    expect(text).toContain('€30');
  });
});

import { readFileSync } from 'node:fs';
describe('入口頁卡片', () => {
  it('兩個工具以卡片列在 /edu 且有圖示', () => {
    const edu = readFileSync('src/pages/Edu.tsx', 'utf8');
    const icons = readFileSync('src/assets/icons/edu/index.tsx', 'utf8');
    for (const slug of ['uni-assist-timeline', 'qualification-check']) {
      expect(edu).toContain(`slug: '${slug}'`);
      expect(icons).toContain(`'${slug}'`);
    }
  });
});

describe('學分換算頁對照經驗值', () => {
  it('顯示 1 學分＝2 ECTS 對照並引用大學法施行細則', () => {
    const src = readFileSync('src/pages/QualificationCheck.tsx', 'utf8');
    expect(src).toContain('REFERENCE_FACTOR = 2');
    expect(src).toContain('PCode=H0030028');
  });
});
