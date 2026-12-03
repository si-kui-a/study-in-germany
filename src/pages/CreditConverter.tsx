import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ECTS_PER_STUDY_YEAR, fmt, localToEcts, positive } from '../lib/creditConversion';

/** Common rule of thumb (NTNU regulation, several German partner lists); reference only, not binding. */
const REFERENCE_FACTOR = 2;

const STEPS: [string, string][] = [
  ['查學年學分', `歐盟定義 ${ECTS_PER_STUDY_YEAR} ECTS＝一學年學習量，先查你系上一學年的正常學分數。`],
  ['算係數', `係數＝${ECTS_PER_STUDY_YEAR} ÷ 一學年學分數。不採固定的「1 學分＝幾 LP」，因各校制度不同。`],
  ['乘上學分', '把要換算的學分乘以係數，與常見的 1 學分＝2 ECTS 對照，看差多少。'],
];

const LIMITS: [string, string][] = [
  ['內容優先', '學分數相同的課，內容與深度仍可能不被認列；德國學校看課程內容與學程要求的領域，不只看總數。'],
  ['領域門檻', '學程若寫「某領域需 X ECTS」，是看該領域的課；請逐科對照課綱，不要只用總學分換算。'],
  ['最終決定', '是否認列由目標校決定；成績單與課程說明的要求，以學程頁與 uni-assist 公告為準。'],
];

const SOURCES = [
  {
    name: '歐盟執委會：ECTS（60 ECTS＝一學年的學習或工作量；學士 180 或 240、碩士多為 90 或 120）',
    url: 'https://education.ec.europa.eu/education-levels/higher-education/inclusive-and-connected-higher-education/european-credit-transfer-and-accumulation-system',
  },
  {
    name: '歐盟：ECTS Users’ Guide 2015',
    url: 'https://education.ec.europa.eu/document/ects-users-guide-2015',
  },
  { name: '教育部：大學法施行細則第 23 條（授課滿 18 小時為 1 學分）', url: 'https://law.moj.gov.tw/LawClass/LawAll.aspx?PCode=H0030028' },
  { name: 'DAAD 課程資料庫（各學程的入學條件）', url: 'https://www2.daad.de/deutschland/studienangebote/international-programmes/en/' },
];

export default function CreditConverter() {
  const [perYear, setPerYear] = useState('');
  const [credits, setCredits] = useState('');
  const year = positive(perYear);
  const mine = positive(credits);
  const result = year !== null && mine !== null ? localToEcts(mine, year) : null;
  const bad = (raw: string, v: number | null) => raw.trim() !== '' && v === null;

  return (
    <div className="space-y-8">
      <div>
        <Link to="/edu/" className="text-xs no-underline">
          ← 赴德指南
        </Link>
      </div>

      <header>
        <h1 className="text-2xl sm:text-3xl font-semibold text-content-primary">學分換算（台灣學分 → ECTS／LP）</h1>
        <p className="text-sm text-content-secondary mt-2 max-w-2xl leading-relaxed">
          德國學程用 ECTS（德文常寫 LP／CP）計算學分，學校不會公開哪些課程算數，只在收件後個案評估。這裡幫你把自己的學分粗估成 ECTS，方便對照學程要求的學分門檻，結果只是估算，不代表學校會這樣認列。
        </p>
      </header>

      <section className="border border-border-subtle rounded-lg p-4 space-y-3 bg-surface-section max-w-xl">
        <h2 className="text-base font-semibold text-content-primary">估算</h2>
        <div>
          <label className="label" htmlFor="cc-year">你的學校一個學年正常修習的學分數</label>
          <input id="cc-year" inputMode="decimal" className="input" value={perYear} onChange={(e) => setPerYear(e.target.value)} placeholder="查你系上的修業規定後填入" />
          {bad(perYear, year) && <p className="text-xs text-state-danger mt-1">請輸入大於 0 的數字。</p>}
        </div>
        <div>
          <label className="label" htmlFor="cc-credits">要換算的學分數</label>
          <input id="cc-credits" inputMode="decimal" className="input" value={credits} onChange={(e) => setCredits(e.target.value)} placeholder="例如某領域已修的總學分" />
          {bad(credits, mine) && <p className="text-xs text-state-danger mt-1">請輸入大於 0 的數字。</p>}
        </div>
        {result && (
          <div className="pt-2 border-t border-border-subtle space-y-1">
            <div className="text-lg font-semibold text-content-primary">約 {fmt(result.ects)} ECTS</div>
            <div className="text-sm text-content-secondary">
              換算係數：{ECTS_PER_STUDY_YEAR} ÷ {fmt(year!)} ＝ 每 1 學分約 {fmt(result.factor)} ECTS
            </div>
            <div className="text-sm text-content-secondary">
              對照經驗值：多所台灣學校（如師大規定）與德國校方名單常用 1 學分＝2 ECTS，此時約 {fmt(mine! * REFERENCE_FACTOR)} ECTS，與上方估算差 {fmt(Math.abs(result.ects - mine! * REFERENCE_FACTOR))} ECTS。也有學校用 1.5 或 2.5，僅供參考，以目標校書面說明為準。
            </div>
          </div>
        )}
      </section>

      <section className="space-y-2 max-w-2xl">
        <h2 className="text-base font-semibold text-content-primary">算法與限制</h2>
        <ol className="grid gap-2 sm:grid-cols-3 list-none p-0">
          {STEPS.map(([k, v], i) => (
            <li key={k} className="border border-border-subtle rounded-lg p-3 bg-surface-section">
              <div className="text-xs text-content-muted">步驟 {i + 1}</div>
              <div className="text-sm font-semibold text-content-primary">{k}</div>
              <div className="text-sm text-content-secondary leading-relaxed mt-1">{v}</div>
            </li>
          ))}
        </ol>
        <div className="overflow-x-auto rounded-lg border border-border-subtle p-1">
          <table className="w-full text-sm border-collapse">
            <tbody>
              {LIMITS.map(([k, v], i) => (
                <tr key={k} className={i > 0 ? 'border-t border-border-subtle' : ''}>
                  <th scope="row" className="text-left font-semibold text-content-primary px-3 py-2 align-top whitespace-nowrap bg-surface-hover">{k}</th>
                  <td className="text-content-secondary px-3 py-2 leading-relaxed">{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
          接著可到<Link to="/edu/uni-assist-timeline/">uni-assist 時程試算</Link>安排送件日。
        </p>
      </section>
    </div>
  );
}
