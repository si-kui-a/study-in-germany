/**
 * Every route a Taiwan applicant can use to reach a German degree seat, and the origin x program matrix.
 * Same rule as admission.ts: transcribed from sources checked 2026-12-04, never computed from scores, and
 * anything the sources do not say is "查無" instead of a guess. `level` tells the reader how firmly each
 * route is backed: primary = read in an official source, secondary = only a school's or third party's own
 * wording, open = no source found, ask the target university.
 */
import { assess, type Origin, type Situation, type Verdict } from './admission';

export type Level = 'primary' | 'secondary' | 'open';
export const LEVEL_LABEL: Record<Level, string> = {
  primary: '官方來源已核對',
  secondary: '僅學校或第三方自述',
  open: '查無明確規定',
};

export interface Route {
  id: string;
  name: string;
  /** Who this route is for. */
  who: string;
  /** What to do, in plain words. */
  how: string;
  level: Level;
  /** What is unknown or must be confirmed with the university. */
  open?: string;
}

export const ROUTES: Route[] = [
  {
    id: 'gsat',
    name: '學測成績直接申請',
    who: '普通高中畢業且考過學測',
    how: '2021 年（含）以前總級分至少 53；2022 年起依領域須有對應科目（DAAD 引 anabin），Goethe 寫四科總分至少 40 且各科達均標。達標即視為有大學入學資格，不必預科。',
    level: 'primary',
    open: '兩份來源對 2022 年起的寫法不同；分科測驗是否採計，查無。',
  },
  {
    id: 'studienkolleg',
    name: '預科 Studienkolleg ＋ Feststellungsprüfung',
    who: '學歷不被直接承認者（學測未達標、高職、專科）',
    how: '申請有結業考的公立預科，約一年（兩學期），依想讀的領域分科組（如理工 T、經濟 W、人文 G）；通過 Feststellungsprüfung 後才算取得入學資格。入學通常需德語 B1–B2。',
    level: 'primary',
    open: '各預科對應的學校類型（大學或應用科學大學）與地區限制不同，申請前先問清楚；科組名稱引自第三方整理。',
  },
  {
    id: 'external-fsp',
    name: '不入學預科、直接報考 Feststellungsprüfung（外部考生）',
    who: '自學或已在德國的人',
    how: '部分預科開放不上課直接報考結業考（卡塞爾、KIT 等）。',
    level: 'open',
    open: '台灣申請人能否報考，查無；各預科條件不同，請直接問。',
  },
  {
    id: 'uni-year',
    name: '台灣四年制大學修滿一學年（同領域）',
    who: '就讀中或已修滿一年的大學生；高中學測未達標者也可走',
    how: 'Goethe：完整修滿一學年、申請同領域科系，不需預科；DAAD 對專科出身寫成「副學士加相關領域學士班至少一學年」。',
    level: 'primary',
    open: '高職出身是否適用，兩份來源寫法不一致，見下方高職一列。',
  },
  {
    id: 'vocational-two',
    name: '高職完整讀兩學年（DAAD 寫法）',
    who: '高職出身',
    how: 'DAAD 引 anabin：高職在台灣完整讀兩個學年才算取得直接入學資格；Goethe 則寫一年大學加預科。',
    level: 'primary',
    open: '兩種說法並列，查無統一規定；請向目標校書面確認。',
  },
  {
    id: 'associate-plus',
    name: '專科＋相關領域學士班一學年',
    who: '五專、二專（二專為推測）',
    how: 'Goethe：插大轉學考到三年級並完整修一學年；DAAD：副學士搭配相關領域學士班至少一學年。申請科系須與專科領域相同。',
    level: 'primary',
    open: '二專兩份來源未單獨列出，本站比照五專，是推測。專科在 anabin 不是 H+。',
  },
  {
    id: 'bachelor-master',
    name: '學士畢業後申請碩士',
    who: '台灣大學（含二技、四技）畢業，學校在 anabin 為 H+',
    how: '自 2005 年起有等值協議，不需預科；學程可能要求最低成績或某領域最低學分，申請科系須與原專業相關。',
    level: 'primary',
  },
  {
    id: 'ib',
    name: 'IB 文憑（國際學校出身）',
    who: '讀 IB Diploma 的國際學校畢業生',
    how: 'DAAD：數學 Analysis and Approaches 與 Applications and Interpretation 兩科皆 HL，開放全部科系；兩科皆 SL，只開放非數理科技領域的限定科系（大學與應用科學大學都適用）；DAAD 另有學校名單例外。',
    level: 'primary',
    open: '各學校能否列入名單、第二外語等細節以 DAAD IB 頁面與目標校為準。',
  },
  {
    id: 'german-school',
    name: '台灣的德國學校 Abitur（如台北歐洲學校德語部）',
    who: '就讀德語部並參加 Abitur 者',
    how: 'Abitur 是德國本地的入學資格。',
    level: 'secondary',
    open: '台北歐洲學校德語部的 Abitur 細節只有學校自述，且本次未能開啟學校網頁核對，查無；請向學校與 anabin 確認。',
  },
  {
    id: 'ap-alevel',
    name: 'AP、A-Level 等其他國際課程',
    who: '讀美式或英式課程者',
    how: '以 anabin 與 DAAD 公布的對照為準。',
    level: 'open',
    open: '本次只核對 IB；AP 與 A-Level 在台灣出身者適用的規則，查無，請查 anabin 與 DAAD 的 GCE 頁面。',
  },
  {
    id: 'eignung',
    name: '藝術、音樂類入學考試（Eignungsprüfung）',
    who: '申請藝術、音樂、設計等學程者',
    how: '這類學程另有術科入學考；考試通過不等於取代學歷資格。',
    level: 'open',
    open: '各校可否以術科取代學歷門檻，台灣專屬規則查無；請查各校入學規定。',
  },
  {
    id: 'vocation-qualified',
    name: '以職業資歷入學（beruflich Qualifizierte）',
    who: '有職業訓練與工作經歷者',
    how: '德國各邦對「無高中學歷但有職業資歷」者有獨立入學途徑。',
    level: 'open',
    open: '這是德國國內邦法規定，外國學歷持有者能否使用，本次查無來源；各校「職業資歷入學」頁面僅供參考。',
  },
  {
    id: 'testas',
    name: 'TestAS 學術性向測驗（輔助，不能取代學歷）',
    who: '想提高錄取機會者，部分學校要求',
    how: '由 g.a.s.t. 舉辦，成績證明你的學習性向；部分學校（如部分應用科學大學）在審查時加分或要求。',
    level: 'secondary',
    open: '各校採計方式與分數門檻不同；本站不引述門檻，因取得的數字只出自搜尋摘要，未核對。',
  },
  {
    id: 'visa',
    name: '簽證階段的配套',
    who: '所有路線',
    how: '拿到入學許可前，可用學生申請簽證；若需先讀預科或語言班，另有備學簽證（Studienvorbereitung）。通常需財力證明（封鎖帳戶，2025 年約 11,904 歐元）。',
    level: 'secondary',
    open: '金額與規定常調整，請以德國在台協會與外交部公布為準。',
  },
];

export const routeById = (id: string): Route => ROUTES.find((r) => r.id === id)!;

/** A real school or statute that runs the route. Not a personal success story: none was found (checked 2026-12-04). */
export interface Case {
  name: string;
  url: string;
  /** What that page actually says, in one line. */
  note: string;
}

export interface Evidence {
  /** One line on why the route works. */
  logic: string;
  cases: Case[];
  /** Said out loud when no case could be found, instead of leaving the card silent. */
  noCase?: string;
}

/** Routes whose rules were not in the official sources get a logic line and cited precedents here. */
export const EVIDENCE: Record<string, Evidence> = {
  'external-fsp': {
    logic: '結業考是「能力檢定」，不是「上課證明」，所以有些邦與預科允許沒上課也能報考；但名額、前提與次數由各預科自訂。',
    cases: [
      { name: '卡塞爾大學預科', url: 'https://www.uni-kassel.de/einrichtung/studienkolleg/pruefungen.html', note: '明列不上預科直接考 Feststellungsprüfung（Externenprüfung）的條件；說明多數人沒準備不易通過。' },
      { name: 'KIT 卡爾斯魯厄預科', url: 'https://www.stk.kit.edu/1924.php', note: '外部考生須與接續入學綁定，且最多只能考兩次。' },
    ],
    noCase: '兩校頁面都沒有寫台灣申請人的實際通過案例，也未查到個人心得。',
  },
  'ap-alevel': {
    logic: '德國把 A-Level 視為「限定科系」的入學資格：科目組合要對得上想讀的領域，所以看科目、不看總分。',
    cases: [
      { name: 'DAAD：GCE 承認規則', url: 'https://www.daad.de/en/studying-in-germany/requirements/gce/', note: '四科中三科 A Level、一科 AS；理工須含數學與一門理科；Applied A Level 不算。' },
    ],
    noCase: 'AP 在台灣出身者的規則與個人案例查無（DAAD 美國版指南連結已失效）。',
  },
  eignung: {
    logic: '藝術類以作品證明能力，法規允許用「特殊藝術天分」補足學歷，但由各邦與各校自行規定。',
    cases: [
      { name: '卡塞爾大學設計學士', url: 'https://www.uni-kassel.de/uni/studium/design-bachelor/bewerbung-und-zulassung.html', note: '沒有高中畢業證書，若入學考評定為「傑出藝術天分」仍可錄取。' },
      { name: '巴伐利亞高教法第 89 條', url: 'https://www.gesetze-bayern.de/Content/Document/BayHIG-89', note: '藝術類學程的特別入學條件與入學考的法源。' },
    ],
    noCase: '外國（含台灣）申請人如何適用，頁面沒寫，個人案例查無。',
  },
  'vocation-qualified': {
    logic: '德國承認「職業經驗＝學習能力」：師傅級證照給全科系資格，學徒加年資只給相關科系；各邦程序不同。',
    cases: [
      { name: 'KMK：職業資歷入學總覽', url: 'https://www.kmk.org/en/bildungsministerkonferenz/vertiefende-bildungsinhalte/berufliche-bildung/hochschulzugang-mit-abschluessen-der-beruflichen-aus-und-weiterbildung.html', note: 'Meister＝全科系；職訓加年資＝相關科系。' },
      { name: '海德堡大學', url: 'https://www.uni-heidelberg.de/de/studium/bewerben-einschreiben/voraussetzungen-fuer-ein-studium/direkter-zugang-zu-einem-studiengang-fuer-meister-und-absolventinnen-gleichwertiger-beruflicher', note: '師傅級與同等進修者直接入學的條件。' },
    ],
    noCase: '兩頁都針對德國職訓；外國職業資格是否同等，查無案例。',
  },
  testas: {
    logic: '用標準化測驗取代「學歷」這一關：分數證明讀得下去，各校決定是替代、必要條件還是加分。',
    cases: [
      { name: '伍珀塔爾大學：TestAS 入學考', url: 'https://www.uni-wuppertal.de/en/international/international-students/application-and-admission/studies-with-degree/university-access-via-testas/', note: '以 TestAS 分數通過後即可入學（Zugangsprüfung），分數門檻見該頁。' },
      { name: 'TestAS：各校採計方式', url: 'https://www.testas.de/en/universities/testas-and-universities/alternative-access-to-higher-education', note: '列出可作為替代入學途徑的學校。' },
    ],
  },
};

/** Origins in the matrix: the five existing ones plus the three paths that only appear in this table. */
export type MatrixOrigin = Origin | 'junior-college-2' | 'ib' | 'german-school' | 'other-intl' | 'work-qualified';
export const MATRIX_ORIGINS: { id: MatrixOrigin; label: string; hint?: string }[] = [
  { id: 'senior-high', label: '普通高中', hint: '含學測' },
  { id: 'vocational', label: '高職' },
  { id: 'junior-college', label: '五專' },
  { id: 'junior-college-2', label: '二專', hint: '推測，非來源明列' },
  { id: 'bachelor-ongoing', label: '大學就讀中' },
  { id: 'bachelor-done', label: '學士畢業' },
  { id: 'ib', label: '國際學校 IB' },
  { id: 'german-school', label: '德國學校 Abitur', hint: '台灣的德語部' },
  { id: 'other-intl', label: 'AP、A-Level', hint: '美式或英式課程' },
  { id: 'work-qualified', label: '職業資歷', hint: '無高中學歷、有職訓與工作年資' },
];

export type Program = 'bachelor-uni' | 'bachelor-fh' | 'art' | 'master';
export const PROGRAMS: { id: Program; label: string; hint: string }[] = [
  { id: 'bachelor-uni', label: '大學學士', hint: 'Universität' },
  { id: 'bachelor-fh', label: '應用科學大學學士', hint: 'Fachhochschule／HAW' },
  { id: 'art', label: '藝術、音樂學程', hint: '學士，含術科考' },
  { id: 'master', label: '碩士', hint: '各校另有學程門檻' },
];

export type CellStatus = Verdict | 'na' | 'open';
export interface Cell {
  status: CellStatus;
  text: string;
  routes: string[];
}

export const CELL_LABEL: Record<CellStatus, string> = {
  direct: '可直接申請',
  conditional: '有條件可申請',
  bridge: '需先補學歷',
  master: '可申請碩士',
  na: '不適用',
  open: '查無',
};

const base: Omit<Situation, 'origin'> = { area: 'stem', era: 'from2022', uni: 'none', gsat: false, fsp: false };
const NEED_BACHELOR = '需先取得學士學位，請見「學士畢業」一列。';
const NO_FH_DIFF = '來源沒有區分大學與應用科學大學的學歷規則，查無差異；';

/** Route ids behind each origin, in the order a reader should consider them. */
const ORIGIN_ROUTES: Record<MatrixOrigin, string[]> = {
  'senior-high': ['gsat', 'studienkolleg', 'uni-year', 'testas'],
  vocational: ['uni-year', 'studienkolleg', 'vocational-two'],
  'junior-college': ['associate-plus', 'studienkolleg'],
  'junior-college-2': ['associate-plus', 'studienkolleg'],
  'bachelor-ongoing': ['uni-year', 'studienkolleg'],
  'bachelor-done': ['bachelor-master'],
  ib: ['ib'],
  'german-school': ['german-school'],
  'other-intl': ['ap-alevel'],
  'work-qualified': ['vocation-qualified'],
};

/** Follow-on routes revealed after a reader picks a route card: what to try next, or what to add on top. */
const NEXT_ROUTES: Record<string, string[]> = {
  gsat: ['uni-year', 'studienkolleg', 'testas'],
  studienkolleg: ['external-fsp', 'testas', 'visa'],
  'external-fsp': ['studienkolleg', 'visa'],
  'uni-year': ['studienkolleg', 'visa'],
  'vocational-two': ['uni-year', 'studienkolleg'],
  'associate-plus': ['studienkolleg', 'visa'],
  'bachelor-master': ['visa'],
  ib: ['visa'],
  'german-school': ['visa'],
  'ap-alevel': ['studienkolleg', 'testas', 'visa'],
  eignung: ['visa'],
  'vocation-qualified': ['testas', 'visa'],
  testas: ['studienkolleg', 'visa'],
  visa: [],
};
export const nextRoutes = (id: string): Route[] => (NEXT_ROUTES[id] ?? []).map(routeById);

function bachelorCell(o: MatrixOrigin, program: Program): Cell {
  const fh = program === 'bachelor-fh' ? NO_FH_DIFF : '';
  const routes = ORIGIN_ROUTES[o];
  if (o === 'ib') {
    return { status: 'conditional', routes, text: `${fh}兩科數學皆 HL：全部科系；皆 SL：僅非數理科技領域的限定科系（DAAD，學校名單另有例外）。` };
  }
  if (o === 'german-school') return { status: 'open', routes, text: `${fh}Abitur 的承認細節只有學校自述，查無官方核對。` };
  if (o === 'bachelor-done') return { status: 'open', routes, text: `${fh}來源只談畢業後讀碩士；改讀第二個學士，查無。` };
  if (o === 'other-intl') return { status: 'open', routes, text: `${fh}A-Level 有 DAAD 規則（科目組合限定科系）；AP 與台灣出身者的規則查無。` };
  if (o === 'work-qualified') return { status: 'open', routes, text: `${fh}德國國內有職業資歷入學；外國職訓資格是否同等，查無。` };
  const mapped: Origin = o === 'junior-college-2' ? 'junior-college' : o;
  const a = assess({ ...base, origin: mapped, uni: mapped === 'bachelor-ongoing' ? 'ongoing' : 'none' });
  return { status: a.verdict, routes, text: `${fh}${a.headline}${o === 'junior-college-2' ? '（二專比照五專，是推測）' : ''}` };
}

function masterCell(o: MatrixOrigin): Cell {
  const routes = ORIGIN_ROUTES[o];
  if (o === 'bachelor-done') {
    const a = assess({ ...base, origin: 'bachelor-done' });
    return { status: a.verdict, routes, text: a.headline };
  }
  return { status: 'na', routes, text: NEED_BACHELOR };
}

function artCell(o: MatrixOrigin): Cell {
  const routes = [...ORIGIN_ROUTES[o], 'eignung'];
  if (o === 'bachelor-done') return { status: 'na', routes, text: '藝術、音樂碩士的入學規定另訂，查無台灣專屬規則。' };
  return { status: 'open', routes, text: '學歷資格同左（見大學學士）；術科入學考與可否替代學歷，台灣專屬規則查無，請看各校入學規定。' };
}

export function matrixCell(o: MatrixOrigin, p: Program): Cell {
  if (p === 'master') return masterCell(o);
  if (p === 'art') return artCell(o);
  return bachelorCell(o, p);
}

export const MATRIX_SOURCES = [
  { name: 'anabin：各國學歷與入學資格評等（含台灣）', url: 'https://anabin.kmk.org/db/schulabschluesse-mit-hochschulzugang' },
  { name: 'DAAD：Studienkollegs 預科說明', url: 'https://www.daad.de/en/studying-in-germany/requirements/studienkollegs/' },
  { name: 'DAAD：IB 文憑在德國的承認', url: 'https://www.daad.de/de/in-deutschland-studieren/voraussetzungen/ib-diploma/' },
  { name: 'uni-assist：台灣申請說明', url: 'https://www.uni-assist.de/tools/laenderhinweise/laenderdetails/country/tw/' },
  { name: 'TestAS（g.a.s.t.）', url: 'https://www.testas.de/en/' },
];
