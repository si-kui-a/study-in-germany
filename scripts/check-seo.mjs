// Technical SEO/GEO audit of the built site (dist/), run as the last build step.
// Source: the 2026-12-01 adopt review (scripts repo docs/外部引入評判紀錄.csv,
// x.com/i/status/2126911827925967124 and m17): every item that a program can decide
// is checked here, so no AI or external SaaS is needed. Search intent and business
// value are the only items left to human judgment.
//
// Reads the files GitHub Pages will serve, so a page "exists" (status 200) exactly
// when dist/<path>/index.html exists, and a link without the trailing slash costs a
// 301 redirect there.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASE_PATH, SITE_URL } from '../site.config.mjs';

const dist = process.argv[2] ?? fileURLToPath(new URL('../dist/', import.meta.url));
// Below this many visible characters a page is effectively empty without JS (m17).
const MIN_TEXT_CHARS = 80;
// Google shows about 40-50 full-width characters of a zh snippet; under 35 it says too little to earn the click.
const MIN_DESCRIPTION_CHARS = 35;
// Guide topics are YMYL (visa, money, residence): the static HTML must carry the official sources,
// not only after a click (WorkflowCard once rendered them only when expanded).
const YMYL_PREFIX = '/edu/';
const YMYL_EXEMPT = new Set(['/edu/', '/edu/visa-selector/', '/edu/visa-matcher/']);
// Hosts linked from the site chrome (footer repo link) on every page; they are not a source.
const SOURCE_LINK = /<a\b[^>]*\bhref="https?:\/\/(?!(?:si-kui-a\.github\.io|github\.com)[/"])[^"]+"/;
// Every indexed page must be reachable from the home page within this many clicks.
const MAX_CLICK_DEPTH = 3;
const ASSET_EXT = /\.(?:js|mjs|css|png|jpe?g|gif|svg|webp|avif|ico|woff2?|ttf|txt|xml|json|pdf|webmanifest)$/i;

const errors = [];
const fail = (msg) => errors.push(msg);
const read = (p) => readFileSync(p, 'utf8');
// Single source: chain slugs are declared in src/lib/chains.ts (a .ts file, so read it as text).
const CHAIN_SLUGS = [...read(fileURLToPath(new URL('../src/lib/chains.ts', import.meta.url))).matchAll(/slug: '([a-z-]+)', prefix/g)].map((m) => m[1]);
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#x27;|&#39;/g, "'");

/** Site path (BASE_PATH-relative, e.g. "/faq/") -> the file GitHub Pages serves. */
const fileFor = (sitePath) => join(dist, ...sitePath.split('/').filter(Boolean), 'index.html');
const sitePathOfUrl = (url) => `/${url.slice(SITE_URL.length)}`;

function walkHtml(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walkHtml(p, out);
    else if (name === 'index.html') out.push(p);
  }
  return out;
}

function rootHtml(html) {
  const start = html.indexOf('<div id="root">');
  const end = html.lastIndexOf('</body>');
  return start < 0 ? '' : html.slice(start, end < 0 ? undefined : end);
}

const visibleText = (html) => decode(html
  .replace(/<script[\s\S]*?<\/script>/gi, ' ')
  .replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

// ---- robots.txt and sitemap.xml ----
const robots = existsSync(join(dist, 'robots.txt')) ? read(join(dist, 'robots.txt')) : '';
if (!robots) fail('robots.txt 不存在');
if (!robots.includes(`Sitemap: ${SITE_URL}sitemap.xml`)) fail(`robots.txt 沒有指向 ${SITE_URL}sitemap.xml`);
if (/^\s*Disallow:\s*\/\s*$/m.test(robots)) fail('robots.txt 擋掉整站（Disallow: /）');

const sitemap = existsSync(join(dist, 'sitemap.xml')) ? read(join(dist, 'sitemap.xml')) : '';
if (!sitemap) fail('sitemap.xml 不存在');
const entries = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, u]) => ({
  loc: decode(u.match(/<loc>([^<]*)<\/loc>/)?.[1] ?? ''),
  lastmod: u.match(/<lastmod>([^<]*)<\/lastmod>/)?.[1],
}));
const locs = new Set();
for (const { loc, lastmod } of entries) {
  if (!loc.startsWith(SITE_URL)) fail(`sitemap 網址不在本站：${loc}`);
  if (!loc.endsWith('/')) fail(`sitemap 網址沒有結尾斜線（GitHub Pages 會 301 轉址）：${loc}`);
  if (locs.has(loc)) fail(`sitemap 網址重複：${loc}`);
  locs.add(loc);
  // W3C Datetime as allowed by the sitemap protocol; only real data dates are written.
  if (lastmod !== undefined && !/^\d{4}-\d{2}(?:-\d{2})?$/.test(lastmod)) fail(`sitemap lastmod 格式錯誤：${loc} ${lastmod}`);
}

// ---- every prerendered page ----
const pages = new Map(); // sitePath -> { title, description, links }
for (const file of walkHtml(dist)) {
  const rel = relative(dist, file).split(sep).slice(0, -1).join('/');
  const sitePath = rel ? `/${rel}/` : '/';
  const url = `${SITE_URL}${rel ? `${rel}/` : ''}`;
  const html = read(file);
  const where = sitePath;

  const titles = [...html.matchAll(/<title>([^<]*)<\/title>/g)].map((m) => decode(m[1]).trim());
  if (titles.length !== 1 || !titles[0]) fail(`${where}：<title> 應恰好一個且非空（目前 ${titles.length} 個）`);
  const description = decode(html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '').trim();
  if (!description) fail(`${where}：缺 meta description`);
  else if ([...description].length < MIN_DESCRIPTION_CHARS) fail(`${where}：meta description 只有 ${[...description].length} 字（門檻 ${MIN_DESCRIPTION_CHARS}）`);
  const canonical = decode(html.match(/<link rel="canonical" href="([^"]*)"/)?.[1] ?? '');
  // Chain branch pages (/schools/<chain>-<city>/) defer to /chains/<chain>/ and stay out of the sitemap.
  const chain = sitePath.match(new RegExp(`^/schools/(${CHAIN_SLUGS.join('|')})-`))?.[1];
  const expected = chain ? `${SITE_URL}chains/${chain}/` : url;
  if (canonical !== expected) fail(`${where}：canonical 應為 ${expected}，實際為 ${canonical || '（無）'}`);
  const ogUrl = decode(html.match(/<meta property="og:url" content="([^"]*)"/)?.[1] ?? '');
  if (ogUrl !== canonical) fail(`${where}：og:url 與 canonical 不一致`);
  if (/<meta[^>]+name="robots"[^>]+noindex/i.test(html)) fail(`${where}：有 noindex`);
  if (chain) {
    if (locs.has(url)) fail(`${where}：連鎖分校頁不應在 sitemap（已指向連鎖頁）`);
    if (!locs.has(expected)) fail(`${where}：指向的連鎖頁 ${expected} 不在 sitemap`);
  } else if (!locs.has(url)) fail(`${where}：預渲染了但不在 sitemap`);

  const body = rootHtml(html);
  const h1 = (body.match(/<h1[\s>]/g) ?? []).length;
  if (h1 !== 1) fail(`${where}：<h1> 應恰好一個（目前 ${h1} 個）`);
  // Client-only state must not be baked into static HTML: crawlers and AI readers take it as page text
  // (offline banner: Node's navigator.onLine is undefined; print header: build-time clock).
  if (/目前離線/.test(body)) fail(`${where}：靜態 HTML 含「目前離線」橫幅（預渲染把離線狀態寫死）`);
  if (/列印於/.test(body)) fail(`${where}：靜態 HTML 含「列印於」建置時間（應只在瀏覽器掛載後寫入）`);
  const textLen = visibleText(body).length;
  if (textLen < MIN_TEXT_CHARS) fail(`${where}：不跑 JS 時正文只有 ${textLen} 字（門檻 ${MIN_TEXT_CHARS}）`);
  const ldTypes = [];
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { ldTypes.push(JSON.parse(m[1])['@type']); } catch { fail(`${where}：JSON-LD 不是合法 JSON`); }
  }
  if (sitePath !== '/' && !ldTypes.includes('BreadcrumbList')) fail(`${where}：缺 BreadcrumbList 結構化資料`);
  // Category pages are lists of official sites: crawlers should get them as an ItemList, not just prose.
  if (/^\/recommendation\/[^/]+\/$/.test(sitePath) && !ldTypes.includes('ItemList')) fail(`${where}：資源分類頁缺 ItemList 結構化資料`);
  // Plan facts are rendered into the static HTML so crawlers see the dated price block.
  if (/^\/recommendation\/(finance|expense)\/$/.test(sitePath) && !body.includes('方案與價格')) fail(`${where}：有方案價格資料的分類頁靜態 HTML 沒有「方案與價格」區塊`);
  if (sitePath === '/data-sources/' && !body.includes('資源清單的連結檢查')) fail(`${where}：資料來源頁缺資源清單的連結檢查段落`);
  if (sitePath.startsWith(YMYL_PREFIX) && !YMYL_EXEMPT.has(sitePath)
      && !SOURCE_LINK.test(body)) {
    fail(`${where}：指南頁不跑 JS 時沒有任何官方／外部來源連結`);
  }
  // A school page must lead on to the visa flow (the next step after picking a school), not end there.
  if (/^\/schools\/[^/]+\/$/.test(sitePath) && !/href="[^"]*\/edu\/visa-selector\/"/.test(body)) {
    fail(`${where}：語校頁沒有連到下一步（簽證選擇）`);
  }
  // The map link must use the official Maps URL form so it resolves to the school, not a blank search.
  if (/^\/schools\/[^/]+\/$/.test(sitePath) && !/href="https:\/\/www\.google\.com\/maps\/search\/\?api=1&amp;query=[^"]+"/.test(body)) {
    fail(`${where}：語校頁沒有官方格式的 Google 地圖連結（maps/search/?api=1&query=）`);
  }

  const links = new Set();
  for (const m of body.matchAll(/<a\b[^>]*\bhref="([^"]*)"/g)) {
    const href = decode(m[1]);
    if (!href.startsWith(BASE_PATH) || ASSET_EXT.test(href.split(/[?#]/)[0])) continue;
    const path = `/${href.slice(BASE_PATH.length).split(/[?#]/)[0]}`;
    if (!path.endsWith('/')) { fail(`${where}：站內連結沒有結尾斜線（會被 301 轉址）：${href}`); continue; }
    if (!existsSync(fileFor(path))) { fail(`${where}：站內連結指向沒有預渲染的頁面（404）：${href}`); continue; }
    links.add(path);
  }
  pages.set(sitePath, { title: titles[0], description, links });
}

for (const loc of locs) {
  if (!pages.has(sitePathOfUrl(loc))) fail(`sitemap 列了不存在的頁面（404）：${loc}`);
}

// ---- llms.txt: AI crawlers follow these links verbatim, so they must hit a page without a redirect ----
const llms = existsSync(join(dist, 'llms.txt')) ? read(join(dist, 'llms.txt')) : '';
for (const [, url] of llms.matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)) {
  if (!url.startsWith(SITE_URL)) continue;
  if (!url.endsWith('/')) fail(`llms.txt 連結沒有結尾斜線（會被 301 轉址）：${url}`);
  else if (!pages.has(sitePathOfUrl(url))) fail(`llms.txt 連結指向不存在的頁面：${url}`);
}

// ---- duplicates across pages ----
for (const key of ['title', 'description']) {
  const seen = new Map();
  for (const [path, p] of pages) {
    const v = p[key];
    if (!v) continue;
    if (seen.has(v)) fail(`${key} 重複：${seen.get(v)} 與 ${path}`);
    else seen.set(v, path);
  }
}

// ---- click depth from the home page ----
const depth = new Map([['/', 0]]);
const queue = ['/'];
while (queue.length) {
  const cur = queue.shift();
  for (const next of pages.get(cur)?.links ?? []) {
    if (depth.has(next)) continue;
    depth.set(next, depth.get(cur) + 1);
    queue.push(next);
  }
}
for (const path of pages.keys()) {
  const d = depth.get(path);
  if (d === undefined) fail(`${path}：從首頁點不到（孤兒頁）`);
  else if (d > MAX_CLICK_DEPTH) fail(`${path}：離首頁 ${d} 次點擊（上限 ${MAX_CLICK_DEPTH}）`);
}

// ---- discoverability through sitemap pages only: Google reads the sitemap and follows links, so
// every sitemap URL needs a link chain that never leaves the sitemap (branch pages are not in it) ----
const inSitemap = new Set([...locs].map(sitePathOfUrl));
const sitemapDepth = new Set(['/']);
const sitemapQueue = ['/'];
while (sitemapQueue.length) {
  for (const next of pages.get(sitemapQueue.shift())?.links ?? []) {
    if (!inSitemap.has(next) || sitemapDepth.has(next)) continue;
    sitemapDepth.add(next);
    sitemapQueue.push(next);
  }
}
for (const path of inSitemap) {
  if (!sitemapDepth.has(path)) fail(`${path}：sitemap 內沒有任何頁面連到它（只能經由不在 sitemap 的頁面到達）`);
}

if (errors.length) {
  console.error(`check-seo: ${errors.length} 項不合格\n- ${errors.join('\n- ')}`);
  process.exit(1);
}
console.log(`check-seo: ${pages.size} 頁、${locs.size} 個 sitemap 網址全部通過`);
