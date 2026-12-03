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
  { id: 'bachelor-ongoing', label: '大學就讀中', hint: '已修滿至少一學年' },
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

export function assess(origin: Origin, area: Area, era: ExamEra): Assessment {
  switch (origin) {
    case 'senior-high': {
      const rule =
        era === 'upto2021'
          ? 'DAAD 與 Goethe 都寫：2021 年（含）以前的學測，總級分至少 53。'
          : `2022 年起：DAAD 引 anabin 的說法是考試科目組合須對應申請領域，你的領域需有「${areaSubjects(area)}」；Goethe 的說法是學測四科總分至少 40 且各科達均標。兩者寫法不同，請兩項都確認。`;
      return {
        verdict: 'conditional',
        headline: '普通高中加學測：達標可不經預科直接申請學士',
        steps: [rule, '備妥語言證明：德語學程多為 C1（Goethe、TestDaF、DSH、telc），英語學程多為 IELTS／TOEFL B2–C1。', '系所可能另列科目要求，以學程頁為準。'],
        caveats: [
          '學測未達標：可去 Studienkolleg（約一年，B1–B2 德語入學，結業考 Feststellungsprüfung），或先在台灣四年制大學完整修一年再申請。',
          '分科測驗（110 年前稱指考）仍在舉辦，但兩份來源都只談學測；分科成績在德國是否採計，查無。',
          NO_CRITERIA_SCOPE,
        ],
      };
    }
    case 'vocational':
      return {
        verdict: 'bridge',
        headline: '高職：不能直接申請，要先補學歷',
        steps: [
          'DAAD：其他類型中等學校（職業類、專門類）要在台灣完整讀完兩個學年，才算取得直接入學資格。',
          'Goethe：在台灣四年制大學完整修一年，再讀 Studienkolleg 並通過 Feststellungsprüfung。',
        ],
        caveats: ['「兩學年」與「一年加預科」兩種說法不一致，查無統一規定；請向目標校國際處書面確認。', NO_CRITERIA_SCOPE],
      };
    case 'junior-college':
      return {
        verdict: 'bridge',
        headline: '五專／二專：要補一年大學課程或通過預科考試，且限同領域',
        steps: [
          'DAAD：副學士（專科）只有搭配「相關領域學士班至少一學年」或通過 Feststellungsprüfung 才符合資格。',
          'Goethe：讀一年 Studienkolleg 並通過 Feststellungsprüfung，或插大轉學考到三年級、完整就讀一學年後以大學生身分申請。',
          'Goethe：申請的科系必須與原專科領域相同。',
        ],
        caveats: [
          '二專：兩份來源沒有單獨列出，本站把它與五專同樣處理，這是推測；請向目標校確認。',
          '專科（Junior College）在 anabin 不是 H+，不能用大學學位的規則。',
          NO_CRITERIA_SCOPE,
        ],
      };
    case 'bachelor-ongoing':
      return {
        verdict: 'conditional',
        headline: '大學就讀中：完整修滿一學年（同領域）後可以大學生身分申請',
        steps: ['Goethe：已完成台灣四年制大學一年以上課程（同領域）者不需預科。', '備妥成績單與課程說明，學分是否足夠見下方「學分換算」。'],
        caveats: ['DAAD 對職業類中等學校出身者寫的是兩學年；若你從高職或專科轉入，請依該出身的規則確認。', NO_CRITERIA_SCOPE],
      };
    case 'bachelor-done':
      return {
        verdict: 'master',
        headline: '學士畢業（含二技）：可申請碩士，不需預科',
        steps: [
          'DAAD：自 2005 年起有等值協議，前提是你的學校在 anabin 為 H+（台灣幾乎所有大學；軍警校與專科除外）。',
          '學程可能另訂最低成績，或要求某領域的最低學分數，請用下方學分換算估算。',
          'Goethe：申請的科系須與原專業相關。',
        ],
        caveats: ['較舊的顧問說法曾認為二技不被承認；兩份較新來源都把二技畢業視同學士，但請查 anabin 你的學校評等。', NO_CRITERIA_SCOPE],
      };
  }
}

export const SOURCES = [
  { name: 'DAAD：台灣高等教育體系分析 2025（內含 anabin 對學測、職業類中學、副學士的說明）', url: 'https://www.daad.de/app/bsa/pdf/long/216/current/' },
  { name: 'anabin：台灣學歷評等（KMK 2015 決議）', url: 'https://anabin.kmk.org/filter/news/newsdetails/artikel//taiwan.html' },
  { name: '歌德學院台灣：德國留學條件須知（學歷、語言與申請重點）', url: 'https://www.goethe.de/ins/tw/cn/spr/blog/stinde.html' },
  { name: '大學入學考試中心（分科測驗、學測）', url: 'https://www.ceec.edu.tw/' },
];
