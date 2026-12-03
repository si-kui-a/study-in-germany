/**
 * Taiwan school path -> German university entry route (Hochschulzugang). Rules are transcribed from
 * two sources checked 2026-12-03 and are NOT computed from scores: DAAD Bildungssystemanalyse Taiwan
 * 2025 (quoting anabin) and the Goethe-Institut Taiwan admission guide (2026 archive copy). Where the
 * two word a rule differently both are shown instead of picking one. Anything neither covers is
 * stated as "查無" rather than guessed.
 */

export type Origin = 'senior-high' | 'vocational' | 'junior-college' | 'bachelor-ongoing' | 'bachelor-done';
export type Area = 'humanities' | 'stem' | 'social';
export type ExamEra = 'upto2021' | 'from2022';
export type Verdict = 'direct' | 'conditional' | 'bridge' | 'master';

export interface Assessment {
  verdict: Verdict;
  headline: string;
  /** Concrete things the user has to satisfy or do, in order. */
  steps: string[];
  /** Where DAAD and Goethe differ, or what neither source covers. */
  caveats: string[];
}

export const ORIGINS: { id: Origin; label: string; hint: string }[] = [
  { id: 'senior-high', label: '普通高中', hint: '含學測成績' },
  { id: 'vocational', label: '高職', hint: '職業類高中' },
  { id: 'junior-college', label: '五專／二專', hint: '專科（含技術學院專科部）' },
  { id: 'bachelor-ongoing', label: '大學就讀中', hint: '台灣四年制大學在學' },
  { id: 'bachelor-done', label: '學士畢業', hint: '含二技、四技、大學；申請碩士' },
];

export const AREAS: { id: Area; label: string; subjects: string }[] = [
  { id: 'humanities', label: '人文', subjects: '社會、國文、英文' },
  { id: 'stem', label: '理工、自然科學、醫學', subjects: '數學 A、自然，加國文或英文' },
  { id: 'social', label: '社會、經濟、法律', subjects: '數學 A、社會，加國文或英文' },
];

export const areaSubjects = (a: Area) => AREAS.find((x) => x.id === a)!.subjects;

const NO_CRITERIA_SCOPE =
  '本站只轉述規則，不替你判斷成績是否達標；最終以 anabin 與目標校公告為準。';

/** Where the user already is on the way to a German bachelor seat. */
export const UNI_OPTIONS: { id: UniStatus; label: string }[] = [
  { id: 'none', label: '還沒入讀' },
  { id: 'ongoing', label: '就讀中，未滿一學年' },
  { id: 'year-done', label: '已修滿一學年（同領域）' },
];

export type UniStatus = 'none' | 'ongoing' | 'year-done';
export interface Situation {
  origin: Origin;
  area: Area;
  era: ExamEra;
  /** Taiwan four-year university study (same field). */
  uni: UniStatus;
  /** Took 學測. */
  gsat: boolean;
  /** Passed Studienkolleg's Feststellungsprüfung. */
  fsp: boolean;
}

const LANG_STEP = '備妥語言證明：德語學程多為 C1（Goethe、TestDaF、DSH、telc），英語學程多為 IELTS／TOEFL B2–C1。';
const PREP_STEP = '預科：Studienkolleg（約一年，需 B1–B2 德語入學），結業考 Feststellungsprüfung 通過後，才算取得直接入學資格。';

function gsatRule(area: Area, era: ExamEra): string {
  return era === 'upto2021'
    ? 'DAAD 與 Goethe 都寫：2021 年（含）以前的學測，總級分至少 53。'
    : `2022 年起：DAAD 引 anabin 的說法是考試科目組合須對應申請領域，你的領域需有「${areaSubjects(area)}」；Goethe 的說法是學測四科總分至少 40 且各科達均標。兩者寫法不同，請兩項都確認。`;
}

/** Never a bare "no": every origin ends in a concrete route to a seat, ordered by what the user has already done. */
export function assess(s: Situation): Assessment {
  const { origin, area, era, uni, gsat, fsp } = s;
  if (origin === 'bachelor-done') {
    return {
      verdict: 'master',
      headline: '學士畢業（含二技）：可申請碩士，不需預科',
      steps: [
        'DAAD：自 2005 年起有等值協議，前提是你的學校在 anabin 為 H+（台灣幾乎所有大學；軍警校與專科除外）。',
        '學程可能另訂最低成績，或要求某領域的最低學分數，請用下方學分換算估算。',
        'Goethe：申請的科系須與原專業相關。',
        LANG_STEP,
      ],
      caveats: ['較舊的顧問說法曾認為二技不被承認；兩份較新來源都把二技畢業視同學士，但請查 anabin 你的學校評等。', NO_CRITERIA_SCOPE],
    };
  }
  if (fsp) {
    return {
      verdict: 'direct',
      headline: '已通過預科 Feststellungsprüfung：可申請學士，領域限你預科的專業組別',
      steps: ['用 Studienkolleg 結業證明申請學士；預科的專業組別要對應你想讀的科系。', LANG_STEP, '系所可能另列科目要求，以學程頁為準。'],
      caveats: [NO_CRITERIA_SCOPE],
    };
  }
  if (origin === 'bachelor-ongoing' || uni === 'year-done' || uni === 'ongoing') {
    // Goethe's university-year route applies to Taiwan four-year study; DAAD adds a different count for vocational secondary.
    const done = uni === 'year-done';
    const vocational = origin === 'vocational';
    const jc = origin === 'junior-college';
    if (done && !vocational) {
      return {
        verdict: 'conditional',
        headline: '已完整修滿一學年（同領域）：可以大學生身分申請，不需預科',
        steps: [
          jc ? 'DAAD：副學士搭配相關領域學士班至少一學年即可；Goethe：插大到三年級並完整修滿一學年，同領域。' : 'Goethe：已完成台灣四年制大學一年以上課程（同領域）者不需預科。',
          '備妥成績單與課程說明，學分是否足夠見下方「學分換算」。',
          LANG_STEP,
        ],
        caveats: [NO_CRITERIA_SCOPE],
      };
    }
    if (done && vocational) {
      return {
        verdict: 'bridge',
        headline: '高職出身、已修滿大學一學年：下一步是預科，不是重來',
        steps: [
          'Goethe：在台灣四年制大學完整修一年之後，讀 Studienkolleg 並通過 Feststellungsprüfung，即可申請學士。',
          'DAAD：高職要在台灣完整讀兩個學年；你已修的第一年算進去，再修滿第二年就符合 DAAD 寫法，也可同時準備預科。',
          PREP_STEP,
        ],
        caveats: ['兩份來源寫法不同（一年加預科，或兩學年），查無統一規定；請向目標校國際處書面確認哪一條適用。', NO_CRITERIA_SCOPE],
      };
    }
    return {
      verdict: 'bridge',
      headline: '大學還沒修滿一學年：先修滿，再依出身走下一步',
      steps: [
        '在台灣四年制大學完整修滿一學年，並盡量選在你想申請德國的同一領域。',
        vocational ? '修滿後依 Goethe 讀預科並通過 Feststellungsprüfung；DAAD 則要求高職出身完整讀兩學年。' : jc ? '修滿後即符合 DAAD 的「相關領域學士班一學年」寫法。' : '修滿後即可以大學生身分申請。',
        '修的期間同步準備德語，可以省掉之後的時間。',
      ],
      caveats: [NO_CRITERIA_SCOPE],
    };
  }
  // No Taiwan university study yet, no FSP.
  if (origin === 'senior-high' && gsat) {
    return {
      verdict: 'conditional',
      headline: '普通高中加學測：達標可不經預科直接申請學士',
      steps: [gsatRule(area, era), LANG_STEP, '系所可能另列科目要求，以學程頁為準。'],
      caveats: [
        '學測未達標：改走預科（Studienkolleg 加 Feststellungsprüfung），或先在台灣四年制大學完整修一年再申請。',
        '分科測驗（110 年前稱指考）仍在舉辦，但兩份來源都只談學測；分科成績在德國是否採計，查無。',
        NO_CRITERIA_SCOPE,
      ],
    };
  }
  if (origin === 'senior-high') {
    return {
      verdict: 'bridge',
      headline: '普通高中、沒考學測：有兩條路可以入學',
      steps: [
        `路線一：補考學測，達標可直接申請（${gsatRule(area, era)}）`,
        `路線二：${PREP_STEP}`,
        '路線三：先在台灣四年制大學完整修一年（同領域），再以大學生身分申請。',
      ],
      caveats: ['分科測驗（110 年前稱指考）仍在舉辦，但兩份來源都只談學測；分科成績在德國是否採計，查無。', NO_CRITERIA_SCOPE],
    };
  }
  if (origin === 'vocational') {
    return {
      verdict: 'bridge',
      headline: '高職：沒有直接入學資格，但有明確的銜接路線',
      steps: [
        '第一步：考進台灣四年制大學，選你想在德國讀的同一領域，完整修滿一學年。',
        `第二步：${PREP_STEP}`,
        '第三步：通過後依領域申請德國學士；同時準備德語與語言證明。',
        'DAAD 另寫法：高職要在台灣完整讀兩個學年才算取得直接入學資格；你可以在第一步多修一年，兩條路都顧到。',
      ],
      caveats: [
        gsat ? '高職出身有考學測：兩份來源的學測規則都是為普通高中寫的，高職學測成績是否採計，查無；請問目標校或 anabin。' : '高職出身不需要學測，但現有來源也沒有說學測可以替代上面的路線。',
        '「兩學年」與「一年加預科」兩種說法不一致，查無統一規定；請向目標校國際處書面確認。',
        NO_CRITERIA_SCOPE,
      ],
    };
  }
  // junior-college, nothing done yet
  return {
    verdict: 'bridge',
    headline: '五專／二專：要補一年大學課程或預科，且限同領域',
    steps: [
      '路線一：Goethe 寫的插大轉學考到三年級，完整就讀一學年（申請科系須與專科領域相同），再以大學生身分申請；DAAD 的對應寫法是「相關領域學士班至少一學年」。',
      `路線二：${PREP_STEP}`,
      '兩條路都需要同步準備德語。',
    ],
    caveats: [
      '二專：兩份來源沒有單獨列出，本站把它與五專同樣處理，這是推測；請向目標校確認。',
      '專科（Junior College）在 anabin 不是 H+，不能用大學學位的規則。',
      NO_CRITERIA_SCOPE,
    ],
  };
}

export const SOURCES = [
  { name: 'DAAD：台灣高等教育體系分析 2025（內含 anabin 對學測、職業類中學、副學士的說明）', url: 'https://www.daad.de/app/bsa/pdf/long/216/current/' },
  { name: 'anabin：台灣學歷評等（KMK 2015 決議）', url: 'https://anabin.kmk.org/filter/news/newsdetails/artikel//taiwan.html' },
  { name: '歌德學院台灣：德國留學條件須知（學歷、語言與申請重點）', url: 'https://www.goethe.de/ins/tw/cn/spr/blog/stinde.html' },
  { name: '大學入學考試中心（分科測驗、學測）', url: 'https://www.ceec.edu.tw/' },
];

export type Subject = 'chinese' | 'english' | 'mathA' | 'social' | 'science';
export const SUBJECTS: { id: Subject; label: string }[] = [
  { id: 'chinese', label: '國文' },
  { id: 'english', label: '英文' },
  { id: 'mathA', label: '數學 A' },
  { id: 'social', label: '社會' },
  { id: 'science', label: '自然' },
];
export type Scores = Partial<Record<Subject, number>>;

/** A 學測 級分 is a whole number 0–15; anything else (blank, text, out of range) counts as not entered. */
export const parseGrade = (raw: string): number | undefined => {
  const n = Number(raw.trim());
  return raw.trim() !== '' && Number.isInteger(n) && n >= 0 && n <= 15 ? n : undefined;
};

const NEED: Record<Area, { all: Subject[]; either?: Subject[] }> = {
  humanities: { all: ['social', 'chinese', 'english'] },
  stem: { all: ['mathA', 'science'], either: ['chinese', 'english'] },
  social: { all: ['mathA', 'social'], either: ['chinese', 'english'] },
};
const label = (s: Subject) => SUBJECTS.find((x) => x.id === s)!.label;

/** Arithmetic on entered 級分 against the numbers the sources print; what the sources leave open is said, not guessed. */
export function scoreCheck(scores: Scores, area: Area, era: ExamEra): string[] {
  const vals = SUBJECTS.map((s) => scores[s.id]).filter((v): v is number => v !== undefined);
  if (vals.length === 0) return ['填入學測各科級分後，這裡會對照規則算出差多少。'];
  const out: string[] = [];
  if (era === 'upto2021') {
    const total = vals.reduce((a, b) => a + b, 0);
    out.push(vals.length < 5 ? `已填 ${vals.length} 科，合計 ${total} 級分；規則是五科總級分至少 53，請補齊再判斷。`
      : `五科總級分 ${total}，門檻 53：${total >= 53 ? '達標' : `差 ${53 - total} 級分`}。`);
    return out;
  }
  const need = NEED[area];
  const missing = need.all.filter((s) => scores[s] === undefined).map(label);
  const eitherOk = !need.either || need.either.some((s) => scores[s] !== undefined);
  const parts = [`${need.all.map(label).join('、')}${need.either ? '，加國文或英文其中一科' : ''}`];
  out.push(`DAAD 寫法：${area === 'humanities' ? '人文' : area === 'stem' ? '理工、自然科學、醫學' : '社會、經濟、法律'}領域需有 ${parts[0]}。` +
    (missing.length || !eitherOk ? `你還沒填：${[...missing, ...(eitherOk ? [] : ['國文或英文'])].join('、')}。` : '所需科目都已填；DAAD 引文沒有寫各科最低級分，查無。'));
  const top4 = [...vals].sort((a, b) => b - a).slice(0, 4);
  if (vals.length >= 4) {
    const t = top4.reduce((a, b) => a + b, 0);
    out.push(`Goethe 寫法：四科總分至少 40；來源沒寫是哪四科，這裡取你最高的四科 ${t}（推測算法）：${t >= 40 ? '達標' : `差 ${40 - t}`}。另需各科達當年均標，均標每年不同，請對照大考中心公布值。`);
  } else out.push('Goethe 寫法：四科總分至少 40 且各科達均標；填滿四科後會算出總分。');
  return out;
}
