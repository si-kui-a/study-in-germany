import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import universitiesData from '../data/universities.json';
import lookupData from '../data/recommendations/lookup.json';
import {
  CARRIER_LABEL,
  KIND_LABEL,
  UNI_TAG_RULES,
  uniCarrier,
  uniKind,
  uniTagIds,
  uniTuition,
  uniDegree,
  TUITION_LABEL,
  DEGREE_LABEL,
  FIELD_LABEL,
  type DegreeKey,
  type TuitionKey,
  type CarrierKey,
  type UniKind,
  type University,
} from '../lib/universityTags';

const universities = universitiesData as University[];
const derived = new Map(
  universities.map((u) => [u.id, { kind: uniKind(u.type, u.name_de), carrier: uniCarrier(u.carrier), tags: uniTagIds(u), tuition: uniTuition(u), degree: uniDegree(u) }]),
);
const count = (pred: (id: string) => boolean) => universities.filter((u) => pred(u.id)).length;
const kindCounts = new Map(
  (Object.keys(KIND_LABEL) as UniKind[]).map((k) => [k, count((id) => derived.get(id)!.kind === k)]),
);
const tagCounts = new Map(UNI_TAG_RULES.map((r) => [r.id, count((id) => derived.get(id)!.tags.includes(r.id))]));
const lands = Array.from(new Set(universities.map((u) => u.land).filter(Boolean) as string[])).sort();
// Only areas that at least one school has evidence for are offered as filter options.
const fieldCounts = new Map(
  Object.keys(FIELD_LABEL).map((f) => [f, universities.filter((u) => u.fields?.includes(f)).length]),
);
const PAGE = 60;

const selectClass = `text-sm px-3 py-2 rounded-lg border border-border-subtle bg-surface-canvas
  text-content-primary focus:outline-none focus:border-brand-burgundy hover:border-brand-gold transition-colors`;

export default function Universities() {
  const [land, setLand] = useState('all');
  const [kind, setKind] = useState<'all' | UniKind>('all');
  const [carrier, setCarrier] = useState<'all' | CarrierKey>('all');
  const [tuition, setTuition] = useState<'all' | TuitionKey>('all');
  const [degree, setDegree] = useState<'all' | DegreeKey>('all');
  const [field, setField] = useState('all');
  const [tags, setTags] = useState<string[]>([]);
  const [q, setQ] = useState('');
  const [shown, setShown] = useState(PAGE);
  const reset = () => setShown(PAGE);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return universities.filter((u) => {
      const d = derived.get(u.id)!;
      if (land !== 'all' && u.land !== land) return false;
      if (kind !== 'all' && d.kind !== kind) return false;
      if (carrier !== 'all' && d.carrier !== carrier) return false;
      if (tuition !== 'all' && d.tuition !== tuition) return false;
      if (degree !== 'all' && d.degree !== degree) return false;
      if (field === 'none' ? u.fields_status === 'ok' && (u.fields?.length ?? 0) > 0 : field !== 'all' && !u.fields?.includes(field)) return false;
      if (!tags.every((t) => d.tags.includes(t))) return false;
      if (!needle) return true;
      return [u.name_zh, u.name_de, u.name_en, u.city].some((v) => v?.toLowerCase().includes(needle));
    });
  }, [land, kind, carrier, tuition, degree, field, tags, q]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-content-primary">德國大學</h1>
        <p className="mt-1 text-sm text-content-secondary">
          收錄德國各類高校 {universities.length} 所（綜合大學、應用科學大學、藝術音樂學院、師範、神學等），可依邦、類型、辦學性質、學費、學制與科系領域篩選。科系領域由程式讀取各校官網的院系與課程連結標題整理，點領域名稱可看出處頁面；只代表官網上看得到該領域，不等於完整開課清單，查無者標「待補」。
          資料整理自維基百科高校列表與 Wikidata，中文校名取自 Wikidata，查無者由本站自譯（標「自譯」，非官方譯名，請以德文校名為準）。各校實際招生條件請以學校官網為準。
        </p>
      </div>

      {/* Route lookup: the same tools as 留德資源「查找」, read from lookup.json so there is one source. */}
      <div className="card text-sm space-y-2">
        <div className="font-medium text-content-primary">找到學校後，下一步查這些</div>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
          {lookupData.map((r) => (
            <li key={r.id}>
              <a href={r.url} target="_blank" rel="noopener noreferrer" className="text-brand-burgundy hover:text-brand-burgundy-hover">
                {r.title}
              </a>
              <span className="text-content-muted">：{r.summary}</span>
            </li>
          ))}
        </ul>
        <Link to="/recommendation/lookup/" className="text-xs text-brand-burgundy hover:text-brand-burgundy-hover">
          查看完整路線查找說明 →
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={q}
          onChange={(e) => { setQ(e.target.value); reset(); }}
          placeholder="搜尋校名或城市"
          aria-label="搜尋校名或城市"
          className={selectClass}
        />
        <select value={land} onChange={(e) => { setLand(e.target.value); reset(); }} className={selectClass} aria-label="邦">
          <option value="all">所有邦</option>
          {lands.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
        <select value={kind} onChange={(e) => { setKind(e.target.value as 'all' | UniKind); reset(); }} className={selectClass} aria-label="類型">
          <option value="all">類型：全部</option>
          {(Object.keys(KIND_LABEL) as UniKind[]).filter((k) => kindCounts.get(k)).map((k) => (
            <option key={k} value={k}>{KIND_LABEL[k]}（{kindCounts.get(k)}）</option>
          ))}
        </select>
        <select value={carrier} onChange={(e) => { setCarrier(e.target.value as 'all' | CarrierKey); reset(); }} className={selectClass} aria-label="辦學性質">
          <option value="all">辦學性質：全部</option>
          {(Object.keys(CARRIER_LABEL) as CarrierKey[]).map((c) => <option key={c} value={c}>{CARRIER_LABEL[c]}</option>)}
        </select>
        <select value={tuition} onChange={(e) => { setTuition(e.target.value as 'all' | TuitionKey); reset(); }} className={selectClass} aria-label="學費">
          <option value="all">學費：全部</option>
          {(Object.keys(TUITION_LABEL) as TuitionKey[]).map((t) => <option key={t} value={t}>{TUITION_LABEL[t]}</option>)}
        </select>
        <select value={degree} onChange={(e) => { setDegree(e.target.value as 'all' | DegreeKey); reset(); }} className={selectClass} aria-label="學制">
          <option value="all">學制：全部</option>
          {(Object.keys(DEGREE_LABEL) as DegreeKey[]).map((k) => <option key={k} value={k}>{DEGREE_LABEL[k]}</option>)}
        </select>
        <select value={field} onChange={(e) => { setField(e.target.value); reset(); }} className={selectClass} aria-label="科系領域">
          <option value="all">科系領域：全部</option>
          {Object.keys(FIELD_LABEL).filter((f) => fieldCounts.get(f)).map((f) => <option key={f} value={f}>{FIELD_LABEL[f]}（{fieldCounts.get(f)}）</option>)}
          <option value="none">官網未查到／待補</option>
        </select>
        <span className="text-xs text-content-muted ml-auto">共 {filtered.length} 所</span>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-content-muted w-20 shrink-0">標籤</span>
        {UNI_TAG_RULES.filter((r) => tagCounts.get(r.id)).map((r) => {
          const on = tags.includes(r.id);
          return (
            <button
              key={r.id}
              type="button"
              aria-pressed={on}
              onClick={() => { setTags((c) => (on ? c.filter((t) => t !== r.id) : [...c, r.id])); reset(); }}
              className={`px-2.5 py-1 min-h-11 inline-flex items-center rounded-lg border transition-colors ${on
                ? 'border-brand-burgundy text-brand-burgundy font-medium'
                : 'border-border-subtle text-content-secondary hover:border-brand-gold'}`}
            >
              {r.label}<span className="ml-1 text-content-muted">{tagCounts.get(r.id)}</span>
            </button>
          );
        })}
        {tags.length > 0 && (
          <button type="button" onClick={() => { setTags([]); reset(); }} className="text-brand-burgundy hover:text-brand-burgundy-hover">
            清除標籤
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="card text-center text-content-muted py-8">沒有符合條件的學校，試試調整篩選條件。</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {filtered.slice(0, shown).map((u) => {
            const d = derived.get(u.id)!;
            return (
              <div key={u.id} className="card">
                <div className="text-sm text-content-muted mb-1">{[u.city, u.land].filter(Boolean).join('・')}</div>
                <div className="font-semibold text-content-primary">{u.name_zh ?? u.name_de}
                  {u.name_zh_src === 'self' && <span className="ml-1.5 text-xs font-normal text-content-muted">自譯</span>}
                </div>
                {u.name_zh && <div className="text-xs text-content-secondary mt-0.5">{u.name_de}</div>}
                <div className="mt-2 text-xs text-brand-gold-hover">
                  {KIND_LABEL[d.kind]}・{CARRIER_LABEL[d.carrier]}
                </div>
                <div className="mt-1 text-xs text-content-secondary">學費：{TUITION_LABEL[d.tuition]}</div>
                <div className="mt-1 text-xs text-content-secondary">
                  {[
                    u.founded_year ? `創校 ${u.founded_year}` : null,
                    u.students ? `約 ${u.students.toLocaleString('en-US')} 名學生` : null,
                    DEGREE_LABEL[d.degree],
                  ].filter(Boolean).join('・')}
                </div>
                <div className="mt-1 text-xs text-content-secondary">
                  科系領域：
                  {u.fields && u.fields.length > 0 ? (
                    u.fields.map((f, i) => (
                      <span key={f}>
                        {i > 0 && '、'}
                        <a href={u.fields_src?.[f]} target="_blank" rel="noopener noreferrer" className="text-brand-burgundy hover:text-brand-burgundy-hover">
                          {FIELD_LABEL[f]}
                        </a>
                      </span>
                    ))
                  ) : <span className="text-content-muted">待補</span>}
                </div>
                <div className="mt-3 flex items-center justify-between text-xs">
                  {u.website ? (
                    <a href={u.website} target="_blank" rel="noopener noreferrer" className="text-brand-burgundy hover:text-brand-burgundy-hover">
                      學校官網 →
                    </a>
                  ) : <span className="text-content-muted">官網待補</span>}
                  <span className="text-content-muted">更新於 {u.updated_at}</span>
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
