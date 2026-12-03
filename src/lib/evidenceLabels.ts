/** Display names for the school_sources.json fields; shared by the school page and /data-sources/. */
export const EVIDENCE_LABELS: Record<string, string> = {
  address: '地址',
  min_age: '最低年齡',
  age_group: '青少年／兒童課程',
  accommodation: '住宿',
  accreditation: '考試（考場）',
  note: '線上課程',
  founded_year: '創校年',
};

/** One evidence page. `label` tells apart several pages under one field (e.g. telc vs TestDaF). */
export interface Evidence {
  url: string;
  fetched: string;
  quote: string;
  label?: string;
}

/** A field holds one evidence page, or an array when several offers each need their own page. */
export type FieldEvidence = Evidence | Evidence[];

/** Flattens a school's evidence into one link per page, in file order. */
export function evidenceLinks(fields: Record<string, FieldEvidence> | undefined) {
  return Object.entries(fields ?? {}).flatMap(([field, ev]) =>
    (Array.isArray(ev) ? ev : [ev]).map((e) => ({
      key: `${field}:${e.url}`,
      text: `${EVIDENCE_LABELS[field] ?? field}${e.label ? `：${e.label}` : ''}`,
      ...e,
    })),
  );
}
