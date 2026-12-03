import schools from '../data/schools.json';

// Single owner of city grouping. Only cities with 2+ schools get a landing page (one-school
// cities already have the school page itself). Chinese names are the common Taiwan usage.
const ZH: Record<string, string> = {
  berlin: '柏林', munich: '慕尼黑', frankfurt: '法蘭克福', koeln: '科隆', duesseldorf: '杜塞道夫',
  heidelberg: '海德堡', stuttgart: '斯圖加特', freiburg: '弗萊堡', hamburg: '漢堡', leipzig: '萊比錫',
  dortmund: '多特蒙德',
};

export interface CityGroup {
  key: string;
  city: string;
  zh: string;
  schools: typeof schools;
}

export const CITY_GROUPS: CityGroup[] = Object.values(
  schools.reduce<Record<string, CityGroup>>((acc, s) => {
    (acc[s.city_key] ??= { key: s.city_key, city: s.city, zh: ZH[s.city_key] ?? s.city, schools: [] }).schools.push(s);
    return acc;
  }, {}),
)
  .filter((g) => g.schools.length >= 2)
  .sort((a, b) => b.schools.length - a.schools.length);

export const cityGroup = (key: string | undefined) => CITY_GROUPS.find((g) => g.key === key);

type Facts = { accommodation?: string | null; accreditation?: unknown[] | null; age_group?: string[] };

/** Per-city facts counted from schools.json, so each city page says something its neighbours don't. */
export function cityFacts(g: CityGroup) {
  const list = g.schools as Facts[];
  const names = (pick: (s: Facts) => boolean) => g.schools.filter((_, i) => pick(list[i])).map((s) => s.name_zh);
  return {
    housing: names((s) => !!s.accommodation),
    exam: names((s) => (s.accreditation?.length ?? 0) > 0),
    youth: names((s) => !!s.age_group?.some((a) => a === 'teen' || a === 'child')),
  };
}
