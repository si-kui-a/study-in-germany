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

/**
 * Build-time prerender entry (scripts/prerender.mjs). Every public route is
 * rendered to static HTML with its own title, description and JSON-LD so
 * crawlers see content without running JavaScript. Routes that only make sense
 * signed in (/my-profile) are left to the 404.html SPA fallback.
 */

export interface RouteMeta {
  path: string;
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
  const page = (path: string, title: string, description: string, jsonLd?: Record<string, unknown>, lastmod?: string) =>
    ({ path, title: `${title} | ${SITE_NAME}`, description, jsonLd, lastmod });
  const faqPages = FAQ_ENTRIES.filter(faqHasOwnPage);
  const topicDate = (t: (typeof EDU_TOPICS)[string]) => newest(t.steps.map((s) => s.updated_at));

  return [
    {
      path: '/',
      title: `${SITE_NAME} | Study in Germany`,
      description: '留德華：德國語言學校評價、赴德指南（簽證、落地、延簽）、留學資源與常見問答。',
      jsonLd: { '@context': 'https://schema.org', '@type': 'WebSite', name: SITE_NAME, url: siteUrl, inLanguage: 'zh-Hant' },
    },
    page('/schools', '德國語言學校評價', `${schools.length} 所德國語言學校，含城市、等級、住宿與使用者六維評分。`, undefined,
      newest(schools.map((s) => s.updated_at))),
    page('/board', '佈告欄', '在德租房、二手交易，以及台灣社群與官方窗口連結。'),
    page('/faq', '常見問答', '留德常見問題：簽證、限制提領帳戶、保險、打工與生活安全。', {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQ_ENTRIES.map((f) => faqQuestion(f.q, faqAnswerText(f))),
    }, newest(FAQ_ENTRIES.map((f) => f.updated_at))),
    page('/edu', '赴德指南', '簽證、落地、延簽、學程申請、獎學金、政策與離境，分步驟整理的赴德流程。', undefined,
      newest(Object.values(EDU_TOPICS).map(topicDate))),
    page('/edu/visa-selector', VISA_SELECTOR_TITLE, '依問答挑選適合的德國簽證類型。'),
    page('/edu/visa-matcher', '簽證快速配對', '比對自身條件與德國各類簽證的要求。'),
    page('/recommendation', '留德資源', '金融、交通、電信、找房等留德資源，每項標示最後核對月份。', undefined,
      newest(ALL_RECOMMENDATIONS.map((r) => r.updated_at))),
    page('/pretrip-challenge', '行前生存挑戰', '出發前檢查自己是否準備好在德國生活。'),
    page('/privacy', '隱私政策', '留德華蒐集哪些資料、如何使用與刪除。'),
    page('/support', '支持本站', '留德華免費、不放廣告；可用的支持方式。'),
    page('/disclosure', '合作揭露', '留德華資源庫的聯盟連結規則與目前筆數。'),
    ...schools.map((s) =>
      page(`/schools/${s.id}`, `${s.name_zh}（${s.city}）`, clip(`${s.name_zh}（${s.name_de}），位於${s.city}。${s.note ?? ''}`), {
        '@context': 'https://schema.org',
        '@type': 'EducationalOrganization',
        name: s.name_de,
        alternateName: s.name_zh,
        address: { '@type': 'PostalAddress', addressLocality: s.city, addressCountry: 'DE' },
        ...(s.website ? { url: s.website } : {}),
      }, s.updated_at),
    ),
    ...Object.entries(EDU_TOPICS).map(([slug, t]) =>
      page(`/edu/${slug}`, `${t.title}｜赴德指南`, clip(t.description), undefined, topicDate(t))),
    ...RECOMMENDATION_CATEGORIES.filter((c) => DATA_MAP[c.key]).map((c) =>
      page(`/recommendation/${c.key}`, `${c.title}｜留德資源`, c.subtitle, undefined,
        newest(DATA_MAP[c.key].map((r) => r.updated_at))),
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
