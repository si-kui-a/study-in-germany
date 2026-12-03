import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import App from './App';
import { ThemeProvider } from './lib/theme';
import { ToastProvider } from './lib/toast';
import { FAQ_ENTRIES } from './components/FAQ';
import { faqAnswerText, faqHasOwnPage } from './lib/faq';
import { EDU_TOPICS } from './lib/eduTopics';
import { RECOMMENDATION_CATEGORIES } from './lib/recommendation';
import { ALL_RECOMMENDATIONS, DATA_MAP } from './lib/recommendationIndex';
import { VISA_SELECTOR_TITLE } from './data/edu/visaCards';
import schools from './data/schools.json';
import { CITY_GROUPS } from './lib/cities';
import { CHAIN_GROUPS, chainOfSchool } from './lib/chains';
import universities from './data/universities.json';

/**
 * Build-time prerender entry (scripts/prerender.mjs). Every public route is
 * rendered to static HTML with its own title, description and JSON-LD so
 * crawlers see content without running JavaScript. Routes that only make sense
 * signed in (/my-profile) are left to the 404.html SPA fallback.
 */

export interface RouteMeta {
  path: string;
  /** Short page name used as the BreadcrumbList item name (prerender.mjs). */
  name: string;
  title: string;
  description: string;
  jsonLd?: Record<string, unknown>;
  /** Sitemap lastmod: newest `updated_at` in the page's data; omitted when the data has none. */
  lastmod?: string;
}

/** Newest date among the given `updated_at` values ('YYYY-MM' / 'YYYY-MM-DD' sort lexically). */
function newest(dates: (string | undefined)[]): string | undefined {
  return dates.filter((d): d is string => Boolean(d)).sort().at(-1);
}

const SITE_NAME = '留德華';
const clip = (s: string, n = 150) => (s.length > n ? `${s.slice(0, n)}…` : s);

function faqQuestion(q: string, answer: string) {
  return { '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: answer } };
}

export function routeMeta(siteUrl: string): RouteMeta[] {
  // canonicalPath: set on chain branch pages so they defer to the chain page (and stay out of the sitemap).
  const page = (path: string, title: string, description: string, jsonLd?: Record<string, unknown>, lastmod?: string, canonicalPath?: string) =>
    ({ path, name: title, title: `${title} | ${SITE_NAME}`, description, jsonLd, lastmod, canonicalPath });
  const faqPages = FAQ_ENTRIES.filter(faqHasOwnPage);
  const topicDate = (t: (typeof EDU_TOPICS)[string]) => newest(t.steps.map((s) => s.updated_at));
  // Descriptions are built from the page's own data (step titles, item names, counts) so they stay
  // specific and above check-seo's minimum length without hand-written filler.
  const topicDescription = (t: (typeof EDU_TOPICS)[string]) =>
    clip(`${t.description} 共 ${t.steps.length} 步：${t.steps.map((s) => s.title_zh).join('、')}。`);
  const categoryDescription = (c: (typeof RECOMMENDATION_CATEGORIES)[number]) => {
    const items = DATA_MAP[c.key];
    return clip(`${c.title}：${c.subtitle}。共 ${items.length} 項，例如 ${items.slice(0, 3).map((r) => r.title).join('、')}；每項標示最後核對月份。`);
  };
  const cityCount = new Set(schools.map((s) => s.city)).size;

  return [
    {
      path: '/',
      name: '首頁',
      title: `${SITE_NAME} | Study in Germany`,
      description: `留德華：${schools.length} 所德國語言學校評價、赴德指南（簽證、限制提領帳戶、落地、延簽、離境）、留學資源與常見問答，給台灣留德學生的繁體中文整理。`,
      jsonLd: { '@context': 'https://schema.org', '@type': 'WebSite', name: SITE_NAME, url: siteUrl, inLanguage: 'zh-Hant' },
    },
    page('/schools', '德國語言學校評價', `${schools.length} 所德國語言學校、分布 ${cityCount} 個城市，列出城市、課程等級、住宿與使用者六維評分，每校標示資料更新月份。`, undefined,
      newest(schools.map((s) => s.updated_at))),
    page('/universities', '德國大學一覽', `${universities.length} 所德國高校（綜合大學、應用科學大學、藝術音樂學院、師範與神學院），依邦、類型與公私立篩選，列出創校年、學生數與官網，並附 uni-assist、DAAD、anabin 查找入口。`, undefined,
      newest(universities.map((u) => u.updated_at))),
    page('/board', '佈告欄', '在德國二手交易、租房（出租／求租）與生活討論的佈告欄；貼文到期自動下架，並整理駐德國台北代表處與台灣、華人社群連結。'),
    page('/faq', '常見問答', `${FAQ_ENTRIES.length} 題留德常見問題：學生簽證、限制提領帳戶、保險、打工時數與生活安全，每題附官方來源。`, {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQ_ENTRIES.map((f) => faqQuestion(f.q, faqAnswerText(f))),
    }, newest(FAQ_ENTRIES.map((f) => f.updated_at))),
    page('/edu', '赴德指南', `${Object.keys(EDU_TOPICS).length} 個主題的赴德流程：簽證、落地、延簽、學程申請、獎學金、政策與離境，每步列出文件、辦理流程、常見錯誤與官方來源。`, undefined,
      newest(Object.values(EDU_TOPICS).map(topicDate))),
    page('/edu/visa-selector', VISA_SELECTOR_TITLE, '用比較卡並列德國各類簽證的適用對象、財力要求信心分級與常見錯誤，挑出適合自己申請的簽證類型。'),
    page('/edu/visa-matcher', '簽證快速配對', '回答赴德目的等幾個問題（工作、已獲大學入學許可、純學語言、依親、打工度假、Au-Pair 等），快速篩出可能適用的德國簽證類型。'),
    page('/edu/uni-assist-timeline', 'uni-assist 時程試算', '輸入學程申請截止日，依 uni-assist 官方建議的至少提前 8 週送件與 4–6 週初審，反推最晚送件日與預計出結果區間，並試算預審文件 VPD 的一年有效期。'),
    page('/edu/qualification-check', '學力與學分檢查（台灣學歷與學分對照德國）', '依出身（普通高中、高職、五專、大學）對照 DAAD 與歌德學院的入學資格規則，並以歐盟「60 ECTS 等於一學年」的定義，依你學校一學年的正常學分數，把台灣學分粗估成德國學程使用的 ECTS，並說明學校個案認列的限制。'),
    page('/recommendation', '留德資源', `${ALL_RECOMMENDATIONS.length} 項留德資源，分金融、交通、電信、找房與獎學金等類別，每項標示最後核對月份與是否為聯盟連結。`, undefined,
      newest(ALL_RECOMMENDATIONS.map((r) => r.updated_at))),
    page('/pretrip-challenge', '行前生存挑戰', '出發去德國前的行前生存挑戰：用「留德生存牌局」情境模擬，檢查自己是否準備好在德國生活，免登入即可玩。'),
    page('/privacy', '隱私政策', '留德華的隱私政策：Google 登入時經 Supabase 取得哪些資料、蒐集哪些類別與用途，以及怎麼申請查詢與刪除。'),
    page('/support', '支持本站', '留德華免費、免註冊即可瀏覽、不放廣告；說明主機網域與資料核對等營運成本由站長自付，以及目前的支持方式。'),
    page('/disclosure', '合作揭露', '留德華資源庫的聯盟連結規則：合作連結如何標示、收錄與排序只看實用不因回饋增減、每項標示最後核對月份，且不放廣告。'),
    ...schools.map((s) => {
      // Optional fields exist only where the school's own site evidences them (school_sources.json).
      const x = s as { address?: string; min_age?: number; verified_at?: string };
      const street = x.address?.match(/^(.*?),?\s*(\d{5})\s+(.+)$/);
      return page(`/schools/${s.id}`, `${s.name_zh}（${s.city}）`, clip(`${s.name_zh}（${s.name_de}），位於${s.city}，課程等級 ${s.level}${x.min_age ? `，收生年齡 ${x.min_age} 歲起` : ''}。${s.note ?? ''}`), {
        '@context': 'https://schema.org',
        '@type': 'EducationalOrganization',
        name: s.name_de,
        alternateName: s.name_zh,
        address: {
          '@type': 'PostalAddress',
          addressLocality: street ? street[3] : s.city,
          addressCountry: 'DE',
          ...(street?.[1] ? { streetAddress: street[1] } : {}),
          ...(street ? { postalCode: street[2] } : {}),
        },
        ...(x.min_age ? { audience: { '@type': 'PeopleAudience', suggestedMinAge: x.min_age } } : {}),
        ...(s.website ? { url: s.website } : {}),
      }, x.verified_at ?? s.updated_at, chainOfSchool(s.id) ? `/chains/${chainOfSchool(s.id)!.slug}` : undefined);
    }),
    page('/data-sources', '資料來源與核對日期', `${schools.length} 所語校的官網核對日期與原文引述來源；官網沒寫的欄位標示查無，不推測，並說明本站為非官方整理。`, undefined,
      newest(schools.map((s) => (s as { verified_at?: string }).verified_at))),
    ...CHAIN_GROUPS.map((g) =>
      page(`/chains/${g.slug}`, `${g.zh} 德國各分校（${g.branches.length} 校區）`,
        clip(`${g.zh} 在德國的 ${g.branches.length} 個校區：${g.branches.map((s) => s.city).join('、')}，列出各校區課程等級與官網核對日期；地址與收生年齡只在官網有明列時才顯示。`), {
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: `${g.zh} 德國各分校`,
          itemListElement: g.branches.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: s.name_de, url: `${siteUrl}schools/${s.id}/` })),
        }, newest(g.branches.map((s) => (s as { verified_at?: string }).verified_at ?? s.updated_at)))),
    ...CITY_GROUPS.map((g) =>
      page(`/cities/${g.key}`, `${g.zh}的德國語言學校（${g.city}）`,
        clip(`${g.city}的 ${g.schools.length} 所語言學校：${g.schools.slice(0, 4).map((s) => s.name_zh).join('、')}等，列出課程等級、住宿、考試標籤與官網核對資訊。`), {
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: `${g.zh}的德國語言學校`,
          itemListElement: g.schools.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: s.name_de, url: `${siteUrl}schools/${s.id}/` })),
        }, newest(g.schools.map((s) => (s as { verified_at?: string }).verified_at ?? s.updated_at)))),
    ...Object.entries(EDU_TOPICS).map(([slug, t]) =>
      page(`/edu/${slug}`, `${t.title}｜赴德指南`, topicDescription(t), undefined, topicDate(t))),
    ...RECOMMENDATION_CATEGORIES.filter((c) => DATA_MAP[c.key]).map((c) =>
      page(`/recommendation/${c.key}`, `${c.title}｜留德資源`, categoryDescription(c), {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: `${c.title}：${c.subtitle}`,
        itemListElement: DATA_MAP[c.key].map((r, i) => ({ '@type': 'ListItem', position: i + 1, name: r.title, url: r.url })),
      }, newest(DATA_MAP[c.key].map((r) => r.updated_at))),
    ),
    // Only answers long enough to stand alone get a page (faqHasOwnPage); the rest stay on /faq/.
    ...faqPages.map((f) =>
      page(`/faq/${f.id}`, f.q, clip(faqAnswerText(f)), {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: [faqQuestion(f.q, faqAnswerText(f))],
      }, f.updated_at),
    ),
  ];
}

/** Renders one route; `basePath` matches the client's BrowserRouter basename. */
export function render(path: string, basePath: string): string {
  const location = basePath.replace(/\/$/, '') + path;
  return renderToString(
    <StrictMode>
      <ThemeProvider>
        <ToastProvider>
          <StaticRouter location={location} basename={basePath}>
            <App />
          </StaticRouter>
        </ToastProvider>
      </ThemeProvider>
    </StrictMode>,
  );
}
