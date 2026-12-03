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
  // Subject areas seen on the school's own website (build_university_fields.py); area id -> page URL.
  // fields_status !== 'ok' (robots, unreachable, no website) means "待補", never a guess.
  fields?: string[];
  fields_src?: Record<string, string>;
  fields_status?: string;
}

// Subject-area labels. Ids must match AREAS in scripts/data-build/build_university_fields.py (test-checked).
export const FIELD_LABEL: Record<string, string> = {
  eng: '工程技術',
  cs: '資訊',
  nat: '自然科學與數學',
  med: '醫學與健康',
  soc: '社會科學與心理',
  biz: '經濟管理與法律',
  hum: '人文語言',
  art: '藝術設計音樂建築',
  edu: '教育與師資',
  theo: '神學',
  agri: '農林、環境與營養',
};

// Degree filter. Only what the source list states: whether the school may award doctorates.
// Bachelor/master offerings are NOT recorded per school, so they are deliberately not claimed.
export type DegreeKey = 'phd' | 'nophd';

export const DEGREE_LABEL: Record<DegreeKey, string> = {
  phd: '可授博士學位',
  nophd: '無博士授予權（學士／碩士為主）',
};

export function uniDegree(u: Pick<University, 'doctorate'>): DegreeKey {
  return u.doctorate ? 'phd' : 'nophd';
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
  { id: 'large', label: '大型（2 萬人以上）', test: (u) => (u.students ?? 0) >= 20000 },
  { id: 'small', label: '小型（3,000 人以下）', test: (u) => u.students !== null && u.students <= 3000 },
  { id: 'old', label: '1800 年前創校', test: (u) => u.founded_year !== null && u.founded_year < 1800 },
  { id: 'hrk', label: 'HRK 會員', test: (u) => u.hrk_member === true },
];

export function uniTagIds(u: University): string[] {
  return UNI_TAG_RULES.filter((r) => r.test(u)).map((r) => r.id);
}

// Tuition for non-EU students, derived by rule from carrier + state only (no per-school scraping).
// Sources (checked 2026-12): BW charges non-EU students EUR 1,500 per semester since WS 2017/18
// (baden-wuerttemberg.de); NRW dropped plans for fees in 2021; Bavaria (e.g. TUM) and Saxony have
// introduced or are legislating non-EU fees, so those states stay "check the school" instead of a guessed amount.
export type TuitionKey = 'free' | 'bw' | 'check' | 'private';

export const TUITION_LABEL: Record<TuitionKey, string> = {
  free: '公立免學費（僅學期費）',
  bw: '巴登-符騰堡：非歐盟每學期 €1,500',
  check: '收費規定有變動，請查學校官網',
  private: '私立：各校自訂學費',
};

export function uniTuition(u: Pick<University, 'carrier' | 'land_key'>): TuitionKey {
  const c = uniCarrier(u.carrier);
  if (c === 'private') return 'private';
  if (c === 'church') return 'check';
  if (u.land_key === 'BW') return 'bw';
  if (u.land_key === 'BY' || u.land_key === 'SN') return 'check';
  return 'free';
}

// Short tuition wording for cards; the long TUITION_LABEL stays in the select and the card tooltip.
export const TUITION_SHORT: Record<TuitionKey, string> = {
  free: '免學費',
  bw: '€1,500／學期',
  check: '請查官網',
  private: '各校自訂',
};

export interface UniDerived {
  kind: UniKind;
  carrier: CarrierKey;
  tags: string[];
  tuition: TuitionKey;
  degree: DegreeKey;
}

export function uniDerive(u: University): UniDerived {
  return { kind: uniKind(u.type, u.name_de), carrier: uniCarrier(u.carrier), tags: uniTagIds(u), tuition: uniTuition(u), degree: uniDegree(u) };
}

export interface UniFilters {
  land: string;
  kind: string;
  carrier: string;
  tuition: string;
  degree: string;
  field: string; // an area id, 'none' (no area found / pending) or 'all'
  tags: string[];
  q: string;
}

export const NO_FILTERS: UniFilters = { land: 'all', kind: 'all', carrier: 'all', tuition: 'all', degree: 'all', field: 'all', tags: [], q: '' };

// Single filter rule. `skip` ignores one facet, which is how each option's count is computed:
// "how many schools would remain if this option were chosen, with every OTHER filter kept".
export function uniMatches(u: University, d: UniDerived, f: UniFilters, skip?: keyof UniFilters): boolean {
  const on = (k: keyof UniFilters) => k !== skip;
  if (on('land') && f.land !== 'all' && u.land !== f.land) return false;
  if (on('kind') && f.kind !== 'all' && d.kind !== f.kind) return false;
  if (on('carrier') && f.carrier !== 'all' && d.carrier !== f.carrier) return false;
  if (on('tuition') && f.tuition !== 'all' && d.tuition !== f.tuition) return false;
  if (on('degree') && f.degree !== 'all' && d.degree !== f.degree) return false;
  if (on('field') && f.field !== 'all') {
    const known = u.fields_status === 'ok' && (u.fields?.length ?? 0) > 0;
    if (f.field === 'none' ? known : !u.fields?.includes(f.field)) return false;
  }
  if (on('tags') && !f.tags.every((t) => d.tags.includes(t))) return false;
  const needle = f.q.trim().toLowerCase();
  if (on('q') && needle && ![u.name_zh, u.name_de, u.name_en, u.city].some((v) => v?.toLowerCase().includes(needle))) return false;
  return true;
}
