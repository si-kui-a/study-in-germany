import { Link } from 'react-router-dom';
import schools from '../data/schools.json';
import sources from '../data/school_sources.json';
import { EVIDENCE_LABELS } from '../lib/evidenceLabels';
import recSources from '../data/recommendation_sources.json';
import { ALL_RECOMMENDATIONS } from '../lib/recommendationIndex';

type Ev = Record<string, { url: string; fetched: string }>;
const ev = sources as Record<string, Ev>;
type RecEv = { status: number; fetched: string; host_changed: boolean };
const recEv = recSources as Record<string, RecEv>;

/** Data provenance page: every figure is computed from schools.json / school_sources.json. */
export default function DataSources() {
  const verified = schools.filter((s) => (s as { verified_at?: string }).verified_at);
  const withEvidence = Object.keys(ev).length;
  const newest = verified.map((s) => (s as { verified_at: string }).verified_at).sort().at(-1);
  const recs = ALL_RECOMMENDATIONS.map((r) => ({ r, e: recEv[r.id] })).filter((x) => x.e);
  const reached = recs.filter((x) => x.e.status === 200).length;
  const recDate = recs.map((x) => x.e.fetched).sort().at(-1);
  // 403/逾時多半是對方擋自動檢查，不等於網站失效，所以只列出「待人工確認」而不下架。
  const unconfirmed = recs.filter((x) => x.e.status !== 200);
  const moved = recs.filter((x) => x.e.status === 200 && x.e.host_changed);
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
                    {EVIDENCE_LABELS[f] ?? f}
                  </a>
                ))}
                {!ev[s.id] && '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 className="text-lg font-semibold pt-4">資源清單的連結檢查</h2>
      <p className="text-sm text-content-secondary leading-relaxed">
        「資源」頁 {recs.length} 項中，{reached} 項的官網在 {recDate} 可正常開啟；{moved.length} 項會轉址到另一個網域。
        這項檢查只確認網站還在、卡片上引用的數字是否出現在頁面文字，不等於逐句人工核對；
        卡片上的「最後核對」月份才是人工核對的時間。
      </p>
      {unconfirmed.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer">待人工確認的 {unconfirmed.length} 項（自動檢查未通過）</summary>
          <ul className="mt-2 space-y-1 text-content-secondary">
            {unconfirmed.map(({ r, e }) => (
              <li key={r.id}>
                <a href={r.url} rel="noopener noreferrer" target="_blank">{r.title}</a>
                {'：'}{e.status === 0 ? '連不上' : `HTTP ${e.status}`}
                {e.status === 403 ? '（多半是對方擋自動檢查）' : ''}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
