import { describe, expect, it } from 'vitest';
import universities from '../src/data/universities.json';
import { uniCarrier, uniKind, uniTagIds, uniTuition, type University } from '../src/lib/universityTags';

const all = universities as University[];

describe('university categories', () => {
  it('classifies the known type strings', () => {
    expect(uniKind('Universität')).toBe('uni');
    expect(uniKind('Fachhochschule / HAW')).toBe('fh');
    expect(uniKind('Künstlerische Hochschule')).toBe('art');
    expect(uniKind('Verwaltungshochschule')).toBe('admin');
    expect(uniKind('Fachhochschule / HAW', 'Theologische Hochschule Friedensau')).toBe('theo');
    expect(uniKind('Fachhochschule / HAW', 'Pädagogische Hochschule Heidelberg')).toBe('edu');
  });

  it('classifies carriers', () => {
    expect(uniCarrier('öffentlich-rechtlich')).toBe('public');
    expect(uniCarrier('privat')).toBe('private');
    expect(uniCarrier('kirchlich')).toBe('church');
  });

  it('leaves no school without a recognised kind except the small special-type group', () => {
    const other = all.filter((u) => uniKind(u.type, u.name_de) === 'other');
    expect(other.length).toBeLessThan(15);
  });

  it('derives tags from fields only', () => {
    const u = { ...all[0], doctorate: true, students: 25000, founded_year: 1386, hrk_member: true };
    expect(uniTagIds(u)).toEqual(['doctorate', 'large', 'old', 'hrk']);
  });

  it('derives tuition from carrier and state only', () => {
    expect(uniTuition({ carrier: 'privat', land_key: 'BW' })).toBe('private');
    expect(uniTuition({ carrier: 'kirchlich', land_key: 'NW' })).toBe('check');
    expect(uniTuition({ carrier: 'öffentlich-rechtlich', land_key: 'BW' })).toBe('bw');
    expect(uniTuition({ carrier: 'öffentlich-rechtlich', land_key: 'BY' })).toBe('check');
    expect(uniTuition({ carrier: 'öffentlich-rechtlich', land_key: 'NW' })).toBe('free');
  });
});
