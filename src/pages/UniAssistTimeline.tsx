import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LEAD_WEEKS, PROCESSING_WEEKS_MAX, PROCESSING_WEEKS_MIN, formatIsoDate, planFromDeadline, vpdExpiry } from '../lib/uniAssistTimeline';

const SOURCES = [
  { name: 'uni-assist：標準流程（處理時間、提前量）', url: 'https://www.uni-assist.de/bewerben/bewerbung-planen/standard-verfahren/' },
  { name: 'uni-assist：VPD（有效期）', url: 'https://www.uni-assist.de/bewerben/bewerbung-planen/vpd/' },
  { name: 'uni-assist：線上申請 FAQ（費用、文件保存）', url: 'https://www.uni-assist.de/faq/online-bewerben/' },
  { name: 'uni-assist：成員學校清單與適用流程', url: 'https://www.uni-assist.de/tools/uni-assist-hochschulen/' },
];

const RULES: [string, string][] = [
  ['送件時間', `至少在截止前 ${LEAD_WEEKS} 週送出線上申請；截止前可補傳缺的文件，截止後不再列入審核。`],
  ['初審', `${PROCESSING_WEEKS_MIN}–${PROCESSING_WEEKS_MAX} 週，從送出當日起算。`],
  ['VPD', '自核發起一年有效，與在 My assist 選的學期無關；不適用 uni-assist 與學校另訂的延後截止安排。'],
  ['文件', '全程線上，不需寄紙本；須為官方簽章或附驗證碼的版本，非德文／英文需附宣誓譯者翻譯。'],
  ['費用', '同學期第一志願 €75，每增加一個志願 €30；已上傳文件最多保存至上次申請結束後 3 個日曆年，新申請仍須重送並重新付費。'],
  ['適用學校', '不是每所學校都走 uni-assist；走標準流程或 VPD 由學校決定，請查官方成員清單。'],
];

/** Local calendar day as YYYY-MM-DD; only called after the user typed a date, so SSR markup is unaffected. */
const todayLocal = () => {
  const d = new Date();
  return formatIsoDate(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
};

export default function UniAssistTimeline() {
  const [deadline, setDeadline] = useState('');
  const [issued, setIssued] = useState('');
  const plan = deadline ? planFromDeadline(deadline, todayLocal()) : null;
  const expiry = issued ? vpdExpiry(issued) : null;

  return (
    <div className="space-y-8">
      <div>
        <Link to="/edu/" className="text-xs no-underline">
          ← 赴德指南
        </Link>
      </div>

      <header>
        <h1 className="text-2xl sm:text-3xl font-semibold text-content-primary">uni-assist 時程試算</h1>
        <p className="text-sm text-content-secondary mt-2 max-w-2xl leading-relaxed">
          輸入目標學程的申請截止日，反推 uni-assist 建議的最晚送件日與預計出結果的區間。截止日由各校自訂，請先到目標學程頁確認再填。
        </p>
      </header>

      <section className="border border-border-subtle rounded-lg p-4 space-y-3 bg-surface-section max-w-xl">
        <h2 className="text-base font-semibold text-content-primary">從截止日反推</h2>
        <div>
          <label className="label" htmlFor="ua-deadline">學程申請截止日</label>
          <input id="ua-deadline" type="date" className="input" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
        </div>
        {deadline && !plan && <p className="text-sm text-state-danger">日期格式不正確，請重新選擇。</p>}
        {plan && (
          <div className="space-y-1.5 pt-2 border-t border-border-subtle">
            <div className="text-lg font-semibold text-content-primary">最晚建議送件日：{plan.submitBy}</div>
            <div className="text-sm text-content-secondary">
              若當天送出，預計 {plan.resultFrom} 至 {plan.resultTo} 之間收到初審結果（{PROCESSING_WEEKS_MIN}–{PROCESSING_WEEKS_MAX} 週，個案可能更久）。
            </div>
            {plan.pastDeadline ? (
              <p className="text-sm text-state-danger">這個截止日已經過了；請改查下一個申請學期的截止日。</p>
            ) : plan.lateForLead ? (
              <p className="text-sm text-state-danger">
                今天已超過建議送件日，來不及留滿 {LEAD_WEEKS} 週。仍可能趕在截止前，但初審結果不一定能及時，建議儘早送出並向目標校確認是否接受。
              </p>
            ) : null}
          </div>
        )}
      </section>

      <section className="border border-border-subtle rounded-lg p-4 space-y-3 bg-surface-section max-w-xl">
        <h2 className="text-base font-semibold text-content-primary">預審文件（VPD）還剩多久</h2>
        <div>
          <label className="label" htmlFor="ua-vpd">VPD 核發日</label>
          <input id="ua-vpd" type="date" className="input" value={issued} onChange={(e) => setIssued(e.target.value)} />
        </div>
        {issued && !expiry && <p className="text-sm text-state-danger">日期格式不正確，請重新選擇。</p>}
        {expiry && <div className="text-lg font-semibold text-content-primary">有效至：{expiry}</div>}
      </section>

      <section className="space-y-2 max-w-2xl">
        <h2 className="text-base font-semibold text-content-primary">試算依據</h2>
        <div className="overflow-x-auto rounded-lg border border-border-subtle p-1">
          <table className="w-full text-sm border-collapse">
            <tbody>
              {RULES.map(([k, v], i) => (
                <tr key={k} className={i > 0 ? 'border-t border-border-subtle' : ''}>
                  <th scope="row" className="text-left font-semibold text-content-primary px-3 py-2 align-top whitespace-nowrap bg-surface-hover">{k}</th>
                  <td className="text-content-secondary px-3 py-2 leading-relaxed">{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-content-muted">以上整理自 uni-assist 官網（2026-12-03 核對），規則可能調整，請以官網為準。</p>
      </section>

      <section className="space-y-2 max-w-2xl">
        <h2 className="text-base font-semibold text-content-primary">官方來源</h2>
        <ul className="list-disc pl-5 space-y-1 text-sm">
          {SOURCES.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noopener noreferrer">{s.name}</a>
            </li>
          ))}
        </ul>
        <p className="text-sm text-content-secondary">
          還在選校？回到<Link to="/universities/">德國大學一覽</Link>用 uni-assist 標籤篩選；學分是否足夠見<Link to="/edu/qualification-check/">學力與學分檢查</Link>。
        </p>
      </section>
    </div>
  );
}
