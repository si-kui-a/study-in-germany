import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ECTS_PER_STUDY_YEAR, fmt, localToEcts, positive } from '../lib/creditConversion';
import { CELL_LABEL, EVIDENCE, LEVEL_LABEL, MATRIX_ORIGINS, MATRIX_SOURCES, PROGRAMS, ROUTES, matrixCell, routeById } from '../lib/admissionRoutes';
import { AREAS, ORIGINS, SOURCES as ADMISSION_SOURCES, assess, parseGrade, scoreCheck, SUBJECTS, type Scores, UNI_OPTIONS, type UniStatus, type Area, type ExamEra, type Origin, type Verdict } from '../lib/admission';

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

const VERDICT_LABEL: Record<Verdict, string> = {
  direct: '可直接申請',
  conditional: '有條件可申請',
  bridge: '需先補學歷',
  master: '可申請碩士',
};

function Choice({ name, value, current, onPick, label, hint }: { name: string; value: string; current: string; onPick: (v: string) => void; label: string; hint?: string }) {
  const on = value === current;
  return (
    <label className={`cursor-pointer rounded-lg border p-2.5 text-sm ${on ? 'border-content-primary bg-surface-hover' : 'border-border-subtle bg-surface-section'}`}>
      <input type="radio" className="sr-only" name={name} value={value} checked={on} onChange={() => onPick(value)} />
      <span className="font-semibold text-content-primary">{label}</span>
      {hint && <span className="block text-xs text-content-muted">{hint}</span>}
    </label>
  );
}

export default function QualificationCheck() {
  const [origin, setOrigin] = useState<Origin>('senior-high');
  const [area, setArea] = useState<Area>('stem');
  const [era, setEra] = useState<ExamEra>('from2022');
  const [uni, setUni] = useState<UniStatus>('none');
  const [gsat, setGsat] = useState(false);
  const [fsp, setFsp] = useState(false);
  const [grades, setGrades] = useState<Record<string, string>>({});
  const scores: Scores = Object.fromEntries(SUBJECTS.map((x) => [x.id, parseGrade(grades[x.id] ?? '')]).filter(([, v]) => v !== undefined));
  // 就讀中 has no 'none' option, so a stale 'none' from another origin reads as 就讀中.
  const uniEff: UniStatus = origin === 'bachelor-ongoing' && uni === 'none' ? 'ongoing' : uni;
  const verdictInfo = assess({ origin, area, era, uni: uniEff, gsat, fsp });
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
        <h1 className="text-2xl sm:text-3xl font-semibold text-content-primary">學力與學分檢查</h1>
        <p className="text-sm text-content-secondary mt-2 max-w-2xl leading-relaxed">
          先看你的台灣學歷在德國算不算符合入學資格，再把學分粗估成 ECTS 對照學程門檻。兩者都只是整理公開規則與估算，不代表學校會這樣認列。
        </p>
      </header>

      <section className="space-y-3 max-w-2xl">
        <h2 className="text-base font-semibold text-content-primary">一、學歷符合入學資格嗎</h2>
        <fieldset className="space-y-1.5">
          <legend className="label">你的出身</legend>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {ORIGINS.map((o) => (
              <Choice key={o.id} name="qc-origin" value={o.id} current={origin} onPick={(v) => setOrigin(v as Origin)} label={o.label} hint={o.hint} />
            ))}
          </div>
        </fieldset>
        {origin !== 'bachelor-done' && (
          <>
            <fieldset className="space-y-1.5">
              <legend className="label">是否已預科結業並通過 Feststellungsprüfung</legend>
              <div className="grid grid-cols-2 gap-2">
                <Choice name="qc-fsp" value="no" current={fsp ? 'yes' : 'no'} onPick={() => setFsp(false)} label="還沒有" />
                <Choice name="qc-fsp" value="yes" current={fsp ? 'yes' : 'no'} onPick={() => setFsp(true)} label="已通過" />
              </div>
            </fieldset>
            <fieldset className="space-y-1.5">
              <legend className="label">台灣四年制大學入讀狀況</legend>
              <div className="grid sm:grid-cols-3 gap-2">
                {UNI_OPTIONS.filter((u) => origin !== 'bachelor-ongoing' || u.id !== 'none').map((u) => (
                  <Choice key={u.id} name="qc-uni" value={u.id} current={uniEff} onPick={(v) => setUni(v as UniStatus)} label={u.label} />
                ))}
              </div>
            </fieldset>
          </>
        )}
        {(origin === 'senior-high' || origin === 'vocational') && (
          <fieldset className="space-y-1.5">
            <legend className="label">是否考過學測</legend>
            <div className="grid grid-cols-2 gap-2">
              <Choice name="qc-gsat" value="no" current={gsat ? 'yes' : 'no'} onPick={() => setGsat(false)} label="沒有" />
              <Choice name="qc-gsat" value="yes" current={gsat ? 'yes' : 'no'} onPick={() => setGsat(true)} label="有" />
            </div>
          </fieldset>
        )}
        {(origin === 'senior-high' || origin === 'vocational') && gsat && (
          <fieldset className="space-y-1.5">
            <legend className="label">學測各科級分（0–15，沒考的科目留空）</legend>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {SUBJECTS.map((x) => (
                <label key={x.id} className="text-sm text-content-secondary">
                  {x.label}
                  <input className="input mt-1 w-full" inputMode="numeric" value={grades[x.id] ?? ''} onChange={(e) => setGrades({ ...grades, [x.id]: e.target.value })} />
                </label>
              ))}
            </div>
            <ul className="list-disc pl-5 space-y-1 text-xs text-content-muted leading-relaxed" aria-live="polite">
              {scoreCheck(scores, area, era).map((l) => <li key={l}>{l}</li>)}
            </ul>
          </fieldset>
        )}
        {origin === 'senior-high' && (
          <>
            <fieldset className="space-y-1.5">
              <legend className="label">學測年度（有考或打算補考時看）</legend>
              <div className="grid grid-cols-2 gap-2">
                <Choice name="qc-era" value="from2022" current={era} onPick={(v) => setEra(v as ExamEra)} label="2022 年起" />
                <Choice name="qc-era" value="upto2021" current={era} onPick={(v) => setEra(v as ExamEra)} label="2021 年（含）以前" />
              </div>
            </fieldset>
            <fieldset className="space-y-1.5">
              <legend className="label">想申請的領域</legend>
              <div className="grid sm:grid-cols-3 gap-2">
                {AREAS.map((a) => (
                  <Choice key={a.id} name="qc-area" value={a.id} current={area} onPick={(v) => setArea(v as Area)} label={a.label} hint={a.subjects} />
                ))}
              </div>
            </fieldset>
          </>
        )}
        <div className="border border-border-subtle rounded-lg p-4 bg-surface-section space-y-2" aria-live="polite">
          <div className="text-xs text-content-muted">{VERDICT_LABEL[verdictInfo.verdict]}</div>
          <div className="text-base font-semibold text-content-primary">{verdictInfo.headline}</div>
          <ol className="list-decimal pl-5 space-y-1 text-sm text-content-secondary leading-relaxed">
            {verdictInfo.steps.map((s) => <li key={s}>{s}</li>)}
          </ol>
          <ul className="list-disc pl-5 space-y-1 text-xs text-content-muted leading-relaxed pt-1 border-t border-border-subtle">
            {verdictInfo.caveats.map((c) => <li key={c}>{c}</li>)}
          </ul>
        </div>
        <p className="text-xs text-content-muted">規則整理自下方來源（2026-12-03 核對）；選好之後可到<Link to="/universities/">德國大學一覽</Link>依領域與學制篩選學校。</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-content-primary">二、所有補足資格的路線</h2>
        <p className="text-sm text-content-secondary max-w-2xl leading-relaxed">
          下列是目前查得到的全部路線。每條標明依據強度：「官方來源已核對」表示內容出自 DAAD、anabin 或歌德學院；「查無明確規定」表示我們找不到來源，不替你猜，請直接問目標校。
        </p>
        <ul className="grid gap-3 md:grid-cols-2 list-none p-0">
          {ROUTES.map((r) => (
            <li key={r.id} id={`route-${r.id}`} className="border border-border-subtle rounded-lg p-4 bg-surface-section space-y-1.5">
              <div className="text-xs text-content-muted">{LEVEL_LABEL[r.level]}</div>
              <p className="text-sm font-semibold text-content-primary">{r.name}</p>
              <p className="text-xs text-content-muted">適用：{r.who}</p>
              <p className="text-sm text-content-secondary leading-relaxed">{r.how}</p>
              {EVIDENCE[r.id] && (
                <div className="text-xs text-content-secondary leading-relaxed pt-1 border-t border-border-subtle space-y-1">
                  <p><span className="text-content-muted">原理：</span>{EVIDENCE[r.id].logic}</p>
                  <ul className="list-none p-0 space-y-0.5">
                    {EVIDENCE[r.id].cases.map((c) => (
                      <li key={c.url}>
                        <span className="text-content-muted">案例：</span>
                        <a href={c.url} target="_blank" rel="noopener noreferrer">{c.name}</a>
                        ，{c.note}
                      </li>
                    ))}
                  </ul>
                  {EVIDENCE[r.id].noCase && <p className="text-content-muted">未找到：{EVIDENCE[r.id].noCase}</p>}
                </div>
              )}
              {r.open && <p className="text-xs text-content-muted leading-relaxed pt-1 border-t border-border-subtle">未確定：{r.open}</p>}
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-content-primary">三、出身 × 學程對照矩陣</h2>
        <p className="text-sm text-content-secondary max-w-2xl leading-relaxed">
          每一列是一種出身，每一欄是一種學程；格子裡是該組合在來源中的結論與可走的路線。沒有來源的組合寫「查無」，不是「不行」。
        </p>
        <div className="overflow-x-auto rounded-lg border border-border-subtle p-1">
          <table className="w-full text-sm border-collapse min-w-[56rem]">
            <thead>
              <tr>
                <th scope="col" className="text-left px-3 py-2 text-content-muted font-normal">出身 ＼ 學程</th>
                {PROGRAMS.map((p) => (
                  <th key={p.id} scope="col" className="text-left px-3 py-2 align-top font-semibold text-content-primary">
                    {p.label}
                    <span className="block text-xs font-normal text-content-muted">{p.hint}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {MATRIX_ORIGINS.map((o) => (
                <tr key={o.id} className="border-t border-border-subtle align-top">
                  <th scope="row" className="text-left font-semibold text-content-primary px-3 py-2 whitespace-nowrap bg-surface-hover">
                    {o.label}
                    {o.hint && <span className="block text-xs font-normal text-content-muted">{o.hint}</span>}
                  </th>
                  {PROGRAMS.map((p) => {
                    const c = matrixCell(o.id, p.id);
                    return (
                      <td key={p.id} className="px-3 py-2 text-content-secondary leading-relaxed">
                        <div className="text-xs font-semibold text-content-primary">{CELL_LABEL[c.status]}</div>
                        <div className="text-xs">{c.text}</div>
                        <div className="text-xs text-content-muted mt-1">
                          路線：
                          {c.routes.map((id, i) => (
                            <span key={id}>
                              {i > 0 && '、'}
                              <a href={`#route-${id}`}>{routeById(id).name.split('（')[0]}</a>
                            </span>
                          ))}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="border border-border-subtle rounded-lg p-4 space-y-3 bg-surface-section max-w-xl">
        <h2 className="text-base font-semibold text-content-primary">四、學分換算（台灣學分 → ECTS）</h2>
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
          {[...ADMISSION_SOURCES, ...MATRIX_SOURCES.filter((m) => !ADMISSION_SOURCES.some((a) => a.url === m.url)), ...SOURCES].map((s) => (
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
