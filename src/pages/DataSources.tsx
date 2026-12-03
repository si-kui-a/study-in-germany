import { Link } from 'react-router-dom';
import schools from '../data/schools.json';
import sources from '../data/school_sources.json';

type Ev = Record<string, { url: string; fetched: string }>;
const ev = sources as Record<string, Ev>;

/** Data provenance page: every figure is computed from schools.json / school_sources.json. */
export default function DataSources() {
  const verified = schools.filter((s) => (s as { verified_at?: string }).verified_at);
  const withEvidence = Object.keys(ev).length;
  const newest = verified.map((s) => (s as { verified_at: string }).verified_at).sort().at(-1);
  return (
    <div className="max-w-3xl mx-auto py-12 space-y-6" id="main-content">
      <h1 className="text-2xl font-semibold">資料來源與核對日期</h1>
      <p className="text-sm text-content-secondary leading-relaxed">
        本站 {schools.length} 所語校中，{verified.length} 所已對照官網核對
        {newest ? `（最近一次 ${newest}）` : ''}；其中 {withEvidence} 所的地址或收生年齡附有官網原文引述。
        官網沒寫的欄位顯示「查無」，不推測。收生年齡未特別標示者，視為年齡不限。
        本站為非官方整理，簽證與入學規定以各地外國人局與學校為準。
      </p>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-content-muted">
            <th className="py-1 pr-3">學校</th><th className="pr-3">官網核對日</th><th>有引述的欄位</th>
          </tr>
        </thead>
        <tbody>
          {schools.map((s) => (
            <tr key={s.id} className="border-t border-border-subtle align-top">
              <td className="py-1 pr-3"><Link to={`/schools/${s.id}/`}>{s.name_zh}</Link></td>
              <td className="pr-3">{(s as { verified_at?: string }).verified_at ?? '尚未核對'}</td>
              <td>
                {Object.entries(ev[s.id] ?? {}).map(([f, e]) => (
                  <a key={f} href={e.url} rel="noopener noreferrer" target="_blank" className="mr-2">
                    {f === 'address' ? '地址' : f === 'min_age' ? '最低年齡' : f === 'age_group' ? '年齡層' : f}
                  </a>
                ))}
                {!ev[s.id] && '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
