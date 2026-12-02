// Single owner of university categories and filter tags. Everything is derived by rule from
// src/data/universities.json fields (built by scripts/data-build/build_universities.py), no AI, no stored copy.

export interface University {
  id: string;
  name_zh: string | null;
  name_zh_src?: 'wikidata' | 'self' | null;
  name_de: string;
  name_en: string | null;
  city: string | null;
  land: string | null;
  land_key: string | null;
  type: string;
  carrier: string;
  doctorate: boolean;
  founded_year: number | null;
  students: number | null;
  hrk_member: boolean | null;
  website: string | null;
  updated_at: string;
}

export type UniKind = 'uni' | 'fh' | 'art' | 'edu' | 'theo' | 'admin' | 'other';

export const KIND_LABEL: Record<UniKind, string> = {
  uni: '綜合／理工大學',
  fh: '應用科學大學（FH／HAW）',
  art: '藝術、音樂、電影學院',
  edu: '師範學院',
  theo: '神學院',
  admin: '行政／公務學院',
  other: '其他',
};

// Order matters: the first matching rule wins (e.g. "Verwaltungsfachhochschule" must not become "fh").
// The source list files theology and teacher-training schools under FH / art types, so those two
// are recognised from the school name instead.
export function uniKind(type: string, name = ''): UniKind {
  if (/Verwaltung/i.test(type)) return 'admin';
  if (/Theolog|Seminar|Priester|Missions|Kirchliche Hochschule/i.test(name)) return 'theo';
  if (/Pädagogische Hochschule/i.test(name)) return 'edu';
  if (/Künstler|Kunst|Musik|Film/i.test(type)) return 'art';
  if (/Fachhochschule|HAW|Angewandte/i.test(type)) return 'fh';
  if (/Universit/i.test(type)) return 'uni';
  return 'other';
}

export type CarrierKey = 'public' | 'private' | 'church';

export const CARRIER_LABEL: Record<CarrierKey, string> = {
  public: '公立',
  private: '私立',
  church: '教會辦學',
};

export function uniCarrier(carrier: string): CarrierKey {
  if (/privat/i.test(carrier)) return 'private';
  if (/kirch|kath|evang/i.test(carrier)) return 'church';
  return 'public';
}

export interface UniTagRule {
  id: string;
  label: string;
  test: (u: University) => boolean;
}

export const UNI_TAG_RULES: UniTagRule[] = [
  { id: 'doctorate', label: '可授博士學位', test: (u) => u.doctorate },
  { id: 'large', label: '大型（2 萬人以上）', test: (u) => (u.students ?? 0) >= 20000 },
  { id: 'small', label: '小型（3,000 人以下）', test: (u) => u.students !== null && u.students <= 3000 },
  { id: 'old', label: '1800 年前創校', test: (u) => u.founded_year !== null && u.founded_year < 1800 },
  { id: 'hrk', label: 'HRK 會員', test: (u) => u.hrk_member === true },
];

export function uniTagIds(u: University): string[] {
  return UNI_TAG_RULES.filter((r) => r.test(u)).map((r) => r.id);
}
