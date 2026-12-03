import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ECTS_PER_STUDY_YEAR, fmt, localToEcts, positive } from '../lib/creditConversion';

/** Common rule of thumb (NTNU regulation, several German partner lists); reference only, not binding. */
const REFERENCE_FACTOR = 2;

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
        <ul className="list-disc pl-5 space-y-1 text-sm text-content-secondary leading-relaxed">
          <li>依據：歐盟定義 {ECTS_PER_STUDY_YEAR} ECTS 相當於一學年的學習量，所以係數＝{ECTS_PER_STUDY_YEAR}÷你學校一學年的正常學分數。本站沒有採用任何「1 學分＝幾 LP」的固定數字，因為各校修業制度不同。</li>
          <li>學分數相同的課，內容與深度仍可能不被認列；德國學校看的是課程內容與學程要求的領域，不只看總數。</li>
          <li>學程若寫「需要某領域 X ECTS」，是看該領域的課，請逐科對照課綱，不要只用總學分換算。</li>
          <li>最終是否認列由目標校決定；成績單、課程說明文件的要求，以學程頁與 uni-assist 公告為準。</li>
        </ul>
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
