import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import FilterChip from '../components/FilterChip';
import universitiesData from '../data/universities.json';
import lookupData from '../data/recommendations/lookup.json';
import {
  CARRIER_LABEL,
  DEGREE_LABEL,
  FIELD_LABEL,
  SUBJECT_LABEL,
  KIND_LABEL,
  LEVEL_LABEL,
  NO_FILTERS,
  SIGNAL_LABEL,
  SIGNAL_SHORT,
  TUITION_FILTER_KEYS,
  TUITION_LABEL,
  TUITION_SHORT,
  UNI_TAG_RULES,
  uniDerive,
  uniMatches,
  type University,
  type UniFilters,
} from '../lib/universityTags';

const universities = universitiesData as unknown as University[];
const derived = new Map(universities.map((u) => [u.id, uniDerive(u)]));
const lands = Array.from(new Set(universities.map((u) => u.land).filter(Boolean) as string[])).sort();
const PAGE = 60;
const UNI_ASSIST_URL = 'https://www.uni-assist.de/tools/uni-assist-hochschulen/';

const selectClass = `max-w-full text-sm px-3 py-2 min-h-11 rounded-lg border border-border-subtle bg-surface-canvas
  text-content-primary focus:outline-none focus:border-brand-burgundy hover:border-brand-gold transition-colors`;
const chipClass = 'inline-flex items-center rounded-md border border-border-subtle px-2 py-0.5 text-xs text-content-secondary';

// Single-choice facets rendered as selects. Order and labels come from universityTags.
type FacetKey = 'land' | 'kind' | 'carrier' | 'tuition' | 'level' | 'lang' | 'tw' | 'ua' | 'field';
type Facet = { key: FacetKey; aria: string; all: string; options: [string, string][] };
const FACETS: Facet[] = [
  { key: 'land', aria: '邦', all: '所有邦', options: lands.map((l) => [l, l]) },
  { key: 'kind', aria: '類型', all: '類型：全部', options: Object.entries(KIND_LABEL) },
  { key: 'carrier', aria: '辦學性質', all: '辦學性質：全部', options: Object.entries(CARRIER_LABEL) },
  { key: 'tuition', aria: '學費', all: '學費：全部', options: TUITION_FILTER_KEYS.map((k) => [k, TUITION_LABEL[k]]) },
  { key: 'level', aria: '學位', all: '學位：全部', options: Object.entries(LEVEL_LABEL) },
  { key: 'lang', aria: '授課語言', all: '授課語言：全部', options: [['en', '英語授課']] },
  { key: 'tw', aria: '台灣姊妹校', all: '台灣姊妹校：全部', options: [['yes', '有台灣姊妹校']] },
  { key: 'ua', aria: 'uni-assist', all: 'uni-assist：全部', options: [['yes', 'uni-assist 會員校']] },
  { key: 'field', aria: '科系領域', all: '科系領域：全部', options: [...Object.entries(FIELD_LABEL), ['none', '官網未查到／待補']] },
];

function Fact({ label, value, title }: { label: string; value: string; title?: string }) {
  return (
    <div title={title}>
      <dt className="text-xs text-content-muted">{label}</dt>
      <dd className="text-sm text-content-primary whitespace-nowrap">{value}</dd>
    </div>
  );
}

export default function Universities() {
  const [f, setF] = useState<UniFilters>(NO_FILTERS);
  const [shown, setShown] = useState(PAGE);
  const set = (patch: Partial<UniFilters>) => { setF((c) => ({ ...c, ...patch })); setShown(PAGE); };

  const filtered = useMemo(() => universities.filter((u) => uniMatches(u, derived.get(u.id)!, f)), [f]);

  // Faceted counts: for each option, how many schools remain if it is chosen while every other filter is kept.
  // Options that would leave nothing are hidden (the currently chosen one always stays so it can be undone).
  const countWith = (patch: Partial<UniFilters>) => {
    const next = { ...f, ...patch };
    return universities.reduce((n, u) => n + (uniMatches(u, derived.get(u.id)!, next) ? 1 : 0), 0);
  };
  const active = FACETS.filter((x) => f[x.key] !== 'all').length + f.tags.length + (f.q.trim() ? 1 : 0);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-content-primary">德國大學</h1>
        <p className="mt-1 text-sm text-content-secondary">
          收錄德國 {universities.length} 所高校，可依邦、類型、辦學性質、學費、學位與科系領域篩選。選了某項之後，沒有對應學校的選項會自動隱藏。
        </p>
        <details className="mt-2 text-xs text-content-muted">
          <summary className="cursor-pointer min-h-11 inline-flex items-center">資料來源與限制</summary>
          <ul className="list-disc pl-5 space-y-1">
            <li>基本資料整理自維基百科高校列表與 Wikidata；中文校名取自 Wikidata，查無者由本站自譯（標「自譯」，非官方譯名，以德文校名為準）。</li>
            <li>科系領域由程式讀取各校官網的院系與課程連結標題，點領域名稱可看出處；只代表官網上看得到該領域，不等於完整開課清單，查無者標「待補」。</li>
            <li>「學位」篩選合併兩種來源：「可授博士學位」來自高校列表；學士／碩士、英語授課、學費說明頁，是程式讀各校官網連結與標題的證據，點卡片上的標籤可看出處頁面。</li>
            <li>「台灣姊妹校」是人工讀過該校官網頁面、確認明列某所台灣大學為交換／夥伴校才標示，目前只收已讀過的少數學校，沒標示不代表沒有。本站不列獎學金篩選：要能確認「不限國籍或台灣人可申請」才算，目前沒有這樣的來源。</li>
            <li>「uni-assist 會員校」抄自 uni-assist 官網的會員校名單（約 160 所，含各校區）；同校不同學程可能仍須直接向學校申請，以學校與 uni-assist 官網為準。</li>
            <li>學費依邦別規則整理（巴登-符騰堡非歐盟每學期 €1,500；北萊茵-西發里亞免學費；巴伐利亞各校自訂；薩克森法案審議中），卡片上的「學費說明」連結為該校官網的學費頁。各邦規定仍在變動，金額以學校官網為準。</li>
            <li>招生條件與學費請以學校官網為準。</li>
          </ul>
        </details>
      </div>

      {/* Route lookup: the same tools as 留德資源「查找」, read from lookup.json so there is one source. */}
      <details className="card text-sm">
        <summary className="cursor-pointer font-medium text-content-primary min-h-11 flex items-center">找到學校後，下一步查這些</summary>
        <ul className="mt-2 grid gap-x-6 gap-y-1 text-xs sm:grid-cols-2">
          {lookupData.map((r) => (
            <li key={r.id}>
              <a href={r.url} target="_blank" rel="noopener noreferrer" className="text-brand-burgundy hover:text-brand-burgundy-hover">
                {r.title}
              </a>
              <span className="text-content-muted">：{r.summary}</span>
            </li>
          ))}
        </ul>
        <Link to="/recommendation/lookup/" className="mt-2 inline-block text-xs text-brand-burgundy hover:text-brand-burgundy-hover">
          查看完整路線查找說明 →
        </Link>
      </details>

      <div className="card space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={f.q}
            onChange={(e) => set({ q: e.target.value })}
            placeholder="搜尋校名或城市"
            aria-label="搜尋校名或城市"
            className={selectClass}
          />
          {FACETS.filter((x) => x.options.length > 1).map((x) => {
            const opts = x.options
              .map(([value, label]) => ({ value, label, n: countWith({ [x.key]: value }) }))
              .filter((o) => o.n > 0 || o.value === f[x.key]);
            return (
              <select key={x.key} value={f[x.key]} onChange={(e) => set({ [x.key]: e.target.value })} className={selectClass} aria-label={x.aria}>
                <option value="all">{x.all}</option>
                {opts.map((o) => <option key={o.value} value={o.value}>{o.label}（{o.n}）</option>)}
              </select>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-content-muted w-10 shrink-0">標籤</span>
          {/* A facet with a single option is a toggle tag, not a one-item dropdown. */}
          {FACETS.filter((x) => x.options.length === 1).map((x) => {
            const [value, label] = x.options[0];
            const on = f[x.key] === value;
            const n = on ? filtered.length : countWith({ [x.key]: value });
            if (n === 0 && !on) return null;
            return (
              <FilterChip key={x.key} on={on} count={n} ariaLabel={x.aria}
                onClick={() => set({ [x.key]: on ? 'all' : value })}>
                {label}
              </FilterChip>
            );
          })}
          {UNI_TAG_RULES.map((r) => {
            const on = f.tags.includes(r.id);
            const n = on ? filtered.length : countWith({ tags: [...f.tags, r.id] });
            if (n === 0 && !on) return null;
            return (
              <FilterChip key={r.id} on={on} count={n}
                onClick={() => set({ tags: on ? f.tags.filter((t) => t !== r.id) : [...f.tags, r.id] })}>
                {r.label}
              </FilterChip>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3 text-xs text-content-muted">
          <span>符合 <span className="text-content-primary font-medium">{filtered.length}</span> / {universities.length} 所</span>
          {active > 0 && (
            <button type="button" onClick={() => set(NO_FILTERS)} className="min-h-11 text-brand-burgundy hover:text-brand-burgundy-hover">
              清除全部篩選（{active}）
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card text-center text-content-muted py-8">沒有符合條件的學校，試試調整篩選條件。</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {filtered.slice(0, shown).map((u) => {
            const d = derived.get(u.id)!;
            return (
              <div key={u.id} className="card flex flex-col gap-3">
                <div>
                  <div className="text-xs text-content-muted">{[u.city, u.land].filter(Boolean).join('・')}</div>
                  <div className="font-semibold text-content-primary">{u.name_zh ?? u.name_de}
                    {u.name_zh_src === 'self' && <span className="ml-1.5 text-xs font-normal text-content-muted">自譯</span>}
                  </div>
                  {u.name_zh && <div className="text-xs text-content-secondary">{u.name_de}</div>}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <span className={chipClass}>{KIND_LABEL[d.kind]}</span>
                  <span className={chipClass}>{CARRIER_LABEL[d.carrier]}</span>
                  <span className={chipClass}>{DEGREE_LABEL[d.degree]}</span>
                </div>

                <dl className="grid grid-cols-3 gap-2">
                  <Fact label="學費" value={TUITION_SHORT[d.tuition]} title={TUITION_LABEL[d.tuition]} />
                  <Fact label="學生數" value={u.students ? `約 ${u.students.toLocaleString('en-US')}` : '—'} />
                  <Fact label="創校" value={u.founded_year ? String(u.founded_year) : '—'} />
                </dl>

                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-content-muted">科系</span>
                  {u.fields && u.fields.length > 0 ? (
                    u.fields.map((k) => {
                      const subs = Object.keys(SUBJECT_LABEL).filter((s) => SUBJECT_LABEL[s].area === k && u.subjects?.[s]);
                      const chip = 'rounded-md border border-border-subtle px-2 py-0.5 text-brand-burgundy hover:border-brand-gold';
                      // Subjects link to the school's own department page; the area link is the fallback when none was found.
                      return subs.length > 0 ? (
                        <span key={k} className="flex flex-wrap items-center gap-1">
                          <span className="text-content-muted">{FIELD_LABEL[k]}：</span>
                          {subs.map((s) => (
                            <a key={s} href={u.subjects?.[s]} target="_blank" rel="noopener noreferrer" className={chip}>
                              {SUBJECT_LABEL[s].label}
                            </a>
                          ))}
                        </span>
                      ) : (
                        <a key={k} href={u.fields_src?.[k]} target="_blank" rel="noopener noreferrer" className={chip}>
                          {FIELD_LABEL[k]}
                        </a>
                      );
                    })
                  ) : <span className="text-content-muted">待補</span>}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-content-muted">官網</span>
                  {Object.keys(SIGNAL_LABEL).filter((k) => u.signals?.[k]).map((k) => (
                    <a key={k} href={u.signals?.[k]} target="_blank" rel="noopener noreferrer"
                      className="rounded-md border border-border-subtle px-2 py-0.5 text-brand-burgundy hover:border-brand-gold">
                      {SIGNAL_SHORT[k]}
                    </a>
                  ))}
                  {!u.signals || Object.keys(u.signals).length === 0 ? <span className="text-content-muted">待補</span> : null}
                </div>

                {(u.taiwan_partner || u.uni_assist) && (
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    {u.taiwan_partner && (
                      <a href={u.taiwan_partner.url} target="_blank" rel="noopener noreferrer"
                        className="rounded-md border border-border-subtle px-2 py-0.5 text-brand-burgundy hover:border-brand-gold">
                        台灣姊妹校：{u.taiwan_partner.partner}
                      </a>
                    )}
                    {u.uni_assist && (
                      <a href={UNI_ASSIST_URL} target="_blank" rel="noopener noreferrer"
                        className="rounded-md border border-border-subtle px-2 py-0.5 text-brand-burgundy hover:border-brand-gold">
                        uni-assist 會員校
                      </a>
                    )}
                  </div>
                )}

                <div className="mt-auto flex items-center justify-between border-t border-border-subtle pt-2 text-xs">
                  {u.website ? (
                    <a href={u.website} target="_blank" rel="noopener noreferrer" className="text-brand-burgundy hover:text-brand-burgundy-hover">
                      學校官網 →
                    </a>
                  ) : <span className="text-content-muted">官網待補</span>}
                  <span className="text-content-muted">更新 {u.updated_at}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {filtered.length > shown && (
        <button type="button" onClick={() => setShown((n) => n + PAGE)} className="text-sm min-h-11 text-brand-burgundy hover:text-brand-burgundy-hover">
          顯示更多（還有 {filtered.length - shown} 所）
        </button>
      )}
    </div>
  );
}
