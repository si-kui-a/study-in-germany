// Single owner of school filter tags. Tags are derived from existing school fields by rules
// (no AI, no stored copy), so they stay correct when schools.json changes.
// Only tags that cover >= 7 of the schools are listed; rarer ones are not useful as filters.

export interface TagSource {
  note?: string | null;
  accommodation?: string | null;
  accreditation?: string[] | null;
}

export type TagGroup = 'exam' | 'housing' | 'kind';

export interface TagRule {
  id: string;
  group: TagGroup;
  label: string;
  test: (s: TagSource) => boolean;
}

export const TAG_GROUP_LABEL: Record<TagGroup, string> = {
  exam: '考試',
  housing: '住宿',
  kind: '類型與形式',
};

// "非官方考場" states the opposite of an exam centre, so it must not count as one.
const examText = (s: TagSource) =>
  `${(s.accreditation ?? []).join(' ')} ${s.note ?? ''}`.replace(/非官方考場/g, '');
const housing = (s: TagSource) => s.accommodation ?? '';
const note = (s: TagSource) => s.note ?? '';

export const TAG_RULES: TagRule[] = [
  { id: 'telc', group: 'exam', label: 'telc', test: (s) => /telc/i.test(examText(s)) },
  { id: 'goethe', group: 'exam', label: 'Goethe', test: (s) => /Goethe/i.test(examText(s)) },
  { id: 'testdaf', group: 'exam', label: 'TestDaF／DSH', test: (s) => /TestDaF|DSH/i.test(examText(s)) },
  { id: 'exam-centre', group: 'exam', label: '官方考場', test: (s) => /考場/.test(examText(s)) },
  { id: 'host-family', group: 'housing', label: '寄宿家庭', test: (s) => /寄宿|Gastfamilie/i.test(housing(s)) },
  {
    id: 'dorm',
    group: 'housing',
    label: '宿舍／公寓',
    test: (s) => /宿舍|公寓|Studentenwohn|Apartment/i.test(housing(s)),
  },
  { id: 'chain', group: 'kind', label: '連鎖', test: (s) => /連鎖/.test(note(s)) },
  { id: 'online', group: 'kind', label: '線上課程', test: (s) => /線上(課程|授課|教學|班)/.test(note(s)) },
  { id: 'intensive', group: 'kind', label: '密集班', test: (s) => /密集/.test(note(s)) },
];

export function schoolTagIds(s: TagSource): string[] {
  return TAG_RULES.filter((r) => r.test(s)).map((r) => r.id);
}

export function schoolTags(s: TagSource): TagRule[] {
  return TAG_RULES.filter((r) => r.test(s));
}
