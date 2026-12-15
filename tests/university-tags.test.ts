import { describe, expect, it } from 'vitest';
import universities from '../src/data/universities.json';
import { readFileSync } from 'node:fs';
import { FIELD_LABEL, SUBJECT_LABEL, LEVEL_LABEL, NO_FILTERS, TUITION_FILTER_KEYS, SIGNAL_LABEL, SIGNAL_SHORT, uniDegree, uniCarrier, uniDerive, uniKind, uniMatches, uniTagIds, uniTuition, type University } from '../src/lib/universityTags';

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
    expect(uniTagIds(u)).toEqual(['large', 'old', 'hrk']);
  });

  it('derives degree only from the doctorate-right field', () => {
    expect(uniDegree({ doctorate: true })).toBe('phd');
    expect(uniDegree({ doctorate: false })).toBe('nophd');
    expect(uniDegree({ doctorate: null })).toBe('unknown');
  });

  it('lists every uni-assist member school the Wikipedia list lacks, with unchecked facts left null', () => {
    const extra = JSON.parse(readFileSync('scripts/data-build/extra_universities.json', 'utf-8')).schools;
    expect(extra.length).toBeGreaterThan(0);
    for (const e of extra) {
      const u = all.find((x) => x.id === e.id);
      expect(u, e.id).toBeDefined();
      expect(u?.uni_assist, e.id).toBe(true);
      expect(u?.doctorate, e.id).toBeNull();
      expect(u?.website, e.id).toMatch(/^https:\/\//);
    }
  });

  it('keeps subject-area ids identical between the build script and the labels', () => {
    const py = readFileSync('scripts/data-build/build_university_fields.py', 'utf-8');
    const ids = [...py.matchAll(/^ {4}"(\w+)": r"/gm)].map((m) => m[1]).sort();
    expect(ids).toEqual(Object.keys(FIELD_LABEL).sort());
  });

  it('keeps subject ids and parent areas identical between the build script and the labels', () => {
    const py = readFileSync('scripts/data-build/build_university_fields.py', 'utf-8');
    const rows = [...py.matchAll(/^ {4}"(\w+)": \("(\w+)", r"/gm)].map((m) => [m[1], m[2]]);
    expect(Object.fromEntries(rows)).toEqual(Object.fromEntries(Object.entries(SUBJECT_LABEL).map(([k, v]) => [k, v.area])));
    for (const [, area] of rows) expect(FIELD_LABEL[area]).toBeTruthy();
  });

  it('every stored subject is a known id with a department page URL, under an area the school also lists', () => {
    for (const u of all) {
      for (const [s, url] of Object.entries(u.subjects ?? {})) {
        expect(SUBJECT_LABEL[s], u.id).toBeTruthy();
        expect(url, u.id).toMatch(/^https?:\/\//);
        expect(u.fields, u.id).toContain(SUBJECT_LABEL[s].area);
      }
      if (u.fields_status !== 'ok') expect(Object.keys(u.subjects ?? {}), u.id).toEqual([]);
    }
  });

  it('build_universities passes the subjects field through: every readable school has the key, others stay empty', () => {
    for (const u of all) {
      if (u.fields_status === 'ok') expect(u.subjects, u.id).toBeTypeOf('object');
    }
    expect(all.filter((u) => Object.keys(u.subjects ?? {}).length > 0).length).toBeGreaterThan(100);
  });

  it('every shown area/subject link was verified by fetching its page (verify_university_links.py)', () => {
    const cache = JSON.parse(readFileSync('scripts/data-build/university_fields_cache.json', 'utf-8'));
    for (const u of all) {
      const e = cache[u.id];
      if (u.fields_status !== 'ok' || !e) continue;
      // a re-crawl drops this mark, so unverified links can never reach the page unnoticed
      expect(e.verified_on, `${u.id}: run verify_university_links.py`).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('keeps signal ids identical between the build script and the labels', () => {
    const py = readFileSync('scripts/data-build/build_university_fields.py', 'utf-8');
    const ids = [...py.matchAll(/^ {4}"(\w+)": \(r"/gm)].map((m) => m[1]);
    expect([...ids].sort()).toEqual(Object.keys(SIGNAL_LABEL).sort());
    expect(Object.keys(SIGNAL_SHORT).sort()).toEqual(Object.keys(SIGNAL_LABEL).sort());
  });

  it('every stored signal is a known id with a page URL', () => {
    for (const u of all) {
      for (const [k, url] of Object.entries(u.signals ?? {})) {
        expect(SIGNAL_LABEL[k], u.id).toBeTruthy();
        expect(url, u.id).toMatch(/^https?:\/\//);
      }
      if (u.fields_status !== 'ok') expect(Object.keys(u.signals ?? {}), u.id).toEqual([]);
    }
  });

  it('only records evidence that points to a page, and only for readable sites', () => {
    for (const u of all) {
      for (const f of u.fields ?? []) {
        expect(FIELD_LABEL[f], u.id).toBeTruthy();
        expect(u.fields_src?.[f], u.id).toMatch(/^https?:\/\//);
      }
      if (u.fields_status !== 'ok') expect(u.fields ?? [], u.id).toEqual([]);
    }
  });

  it('area/subject links are never event or news pages, which expire (issue #157: /termine/ and /veranstaltungen/ links went 404)', () => {
    const urls = all.flatMap((u) => Object.values({ ...(u.fields_src ?? {}), ...(u.subjects ?? {}) }));
    expect(urls.filter((x) => /\/(termine?|veranstaltung(en)?|news|events?)(\/|$)/i.test(new URL(x).pathname))).toEqual([]);
  });

  it('hand-checked website fixes reach the page and carry their check date', () => {
    const fix = JSON.parse(readFileSync('scripts/data-build/website_overrides.json', 'utf-8')).schools;
    for (const [id, f] of Object.entries(fix) as [string, { website: string; checked: string }][]) {
      expect(all.find((u) => u.id === id)?.website, `${id}: run build_universities.py --offline`).toBe(f.website);
      expect(f.checked, id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('area/subject links are department pages: at most a quarter of them may be a bare site root', () => {
    const urls = all.flatMap((u) => Object.values({ ...(u.fields_src ?? {}), ...(u.subjects ?? {}) }));
    const root = urls.filter((x) => new URL(x).pathname.replace(/\//g, '') === '');
    expect(root.length / urls.length).toBeLessThan(0.25);
  });

  it('one degree facet covers bachelor, master and doctorate; tuition select leaves private/church to the carrier select', () => {
    const phd = all.filter((u) => u.doctorate === true);
    expect(phd.length).toBeGreaterThan(0);
    expect(all.filter((u) => uniDerive(u).level.includes('phd'))).toEqual(phd);
    expect(Object.keys(LEVEL_LABEL)).toEqual(['bachelor', 'master', 'phd']);
    expect(TUITION_FILTER_KEYS).not.toContain('private');
    expect(TUITION_FILTER_KEYS).not.toContain('check');
  });

  it('derives tuition from carrier and state only', () => {
    expect(uniTuition({ carrier: 'privat', land_key: 'BW' })).toBe('private');
    expect(uniTuition({ carrier: 'kirchlich', land_key: 'NW' })).toBe('check');
    expect(uniTuition({ carrier: 'öffentlich-rechtlich', land_key: 'BW' })).toBe('bw');
    expect(uniTuition({ carrier: 'öffentlich-rechtlich', land_key: 'BY' })).toBe('by');
    expect(uniTuition({ carrier: 'öffentlich-rechtlich', land_key: 'SN' })).toBe('sn');
    expect(uniTuition({ carrier: 'öffentlich-rechtlich', land_key: 'NW' })).toBe('free');
  });
});

describe('faceted filtering (uniMatches)', () => {
  const run = (f: Partial<typeof NO_FILTERS>, skip?: keyof typeof NO_FILTERS) =>
    all.filter((u) => uniMatches(u, uniDerive(u), { ...NO_FILTERS, ...f }, skip));

  it('no filters keeps every school', () => {
    expect(run({}).length).toBe(all.length);
  });

  it('skip ignores only that facet, so option counts reflect the OTHER filters', () => {
    const bw = run({ land: 'Baden-Württemberg' });
    expect(bw.length).toBeGreaterThan(0);
    expect(run({ land: 'Baden-Württemberg', kind: 'fh' }, 'land').length).toBe(run({ kind: 'fh' }).length);
  });

  it('every option that is offered after a selection matches at least one school, and hidden ones match none', () => {
    const base = { carrier: 'private' } as const;
    const kinds = Array.from(new Set(all.map((u) => uniDerive(u).kind)));
    for (const k of kinds) {
      const n = run({ ...base, kind: k }).length;
      const real = all.filter((u) => uniDerive(u).carrier === 'private' && uniDerive(u).kind === k).length;
      expect(n).toBe(real);
    }
  });

  it('signal facets match only schools whose site showed the evidence page', () => {
    const level = run({ level: 'master' });
    expect(level.length).toBeGreaterThan(0);
    for (const u of level) expect(u.signals?.master).toMatch(/^https?:\/\//);
    for (const u of run({ lang: 'en' })) expect(u.signals?.lang_en).toBeTruthy();
  });

  it('Taiwan partner and uni-assist tags match only schools carrying that checked fact, with a source page', () => {
    const tw = run({ tw: 'yes' });
    expect(tw.length).toBeGreaterThan(0);
    for (const u of tw) {
      expect(u.taiwan_partner?.partner, u.id).toBeTruthy();
      expect(u.taiwan_partner?.url, u.id).toMatch(/^https?:\/\//);
    }
    const ua = run({ ua: 'yes' });
    expect(ua.length).toBeGreaterThan(100);
    for (const u of ua) expect(u.uni_assist, u.id).toBe(true);
    // both tags together = intersection, never a union
    expect(run({ tw: 'yes', ua: 'yes' }).length).toBe(tw.filter((u) => u.uni_assist).length);
  });

  it('no scholarship claim is stored: eligibility cannot be shown by a link word', () => {
    for (const u of all) {
      for (const k of ['grant', 'grant_intl', 'taiwan']) expect(u.signals?.[k], u.id).toBeUndefined();
    }
  });

  it("field 'none' matches only schools with no evidenced area", () => {
    for (const u of run({ field: 'none' })) expect(u.fields_status === 'ok' && (u.fields?.length ?? 0) > 0).toBe(false);
    for (const u of run({ field: 'cs' })) expect(u.fields).toContain('cs');
  });
});
