/**
 * Phase AO：faq.json 部分題目改用結構化格式（summary/points/detail），
 * 與簡單題目（純 q/a）並存。`FaqItem`（src/lib/types.ts，受保護）仍是純
 * q/a 形狀，故另立此型別涵蓋兩種格式，避免動受保護檔案。
 */
export interface FaqEntry {
  /** URL slug for /faq/<id>; validated unique by check-content-data. */
  id: string;
  q: string;
  a?: string;
  summary?: string;
  points?: string[];
  detail?: string;
  /** Last date the answer was checked against its sources ('YYYY-MM' or 'YYYY-MM-DD'). Shown only when present. */
  updated_at?: string;
  /** Official sources for the answer. Shown only when present; never invented. */
  sources?: { name: string; url: string }[];
}

/**
 * A question gets its own indexable page (/faq/<id>/) only when the answer is
 * long enough to stand alone; shorter ones would be thin pages, so they live
 * only as anchors on /faq/. Measured on the full text including `detail`
 * (2026-12-01: short answers are 61–79 chars, long ones 640–740).
 */
export const FAQ_PAGE_MIN_CHARS = 300;

export function faqHasOwnPage(f: FaqEntry): boolean {
  return faqSearchableText(f).length >= FAQ_PAGE_MIN_CHARS;
}

/** The one place that decides where a question links to. */
export function faqPath(f: FaqEntry): string {
  return faqHasOwnPage(f) ? `/faq/${f.id}/` : `/faq/#${f.id}`;
}

/** 供搜尋索引/預覽使用的可搜尋文字，兩種格式皆適用 */
export function faqSearchableText(f: FaqEntry): string {
  if (f.a) return f.a;
  return [f.summary ?? '', ...(f.points ?? []), f.detail ?? ''].join(' ');
}

/** Plain-text answer for meta descriptions and FAQPage JSON-LD. */
export function faqAnswerText(f: FaqEntry): string {
  if (f.a) return f.a;
  return [f.summary ?? '', ...(f.points ?? [])].filter(Boolean).join(' ');
}

/** 供搜尋結果預覽用的簡短摘要，兩種格式皆適用 */
export function faqPreviewText(f: FaqEntry): string {
  return f.a ?? f.summary ?? f.detail ?? '';
}
