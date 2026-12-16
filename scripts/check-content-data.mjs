import { readFile, readdir } from 'node:fs/promises';
import { join, relative, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const dataRoot = join(root, 'src', 'data');
const errors = [];
const planFactRules = JSON.parse(await readFile(join(dataRoot, 'planFactRules.json'), 'utf8'));

async function jsonFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  return (await Promise.all(entries.map((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? jsonFiles(path) : entry.name.endsWith('.json') ? [path] : [];
  }))).flat();
}

function requiredString(value, label) {
  if (typeof value !== 'string' || !value.trim()) errors.push(`${label} 不可空白`);
}
function validUrl(value, label) {
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('protocol');
  } catch { errors.push(`${label} 必須是 http(s) URL`); }
}

const parsed = new Map();
for (const file of await jsonFiles(dataRoot)) {
  try { parsed.set(file, JSON.parse(await readFile(file, 'utf8'))); }
  catch (error) { errors.push(`${relative(root, file)}：JSON 無法解析（${error.message}）`); }
}

const schools = parsed.get(join(dataRoot, 'schools.json')) ?? [];
const schoolIds = new Set();
for (const [index, school] of schools.entries()) {
  const label = `schools.json[${index}]`;
  for (const field of ['id', 'name_zh', 'name_de', 'city', 'level', 'updated_at']) requiredString(school[field], `${label}.${field}`);
  if (schoolIds.has(school.id)) errors.push(`${label} ID 重複：${school.id}`);
  schoolIds.add(school.id);
  if (!/^\d{4}-\d{2}$/.test(school.updated_at ?? '')) errors.push(`${label}.updated_at 必須為 YYYY-MM`);
  if (school.website) validUrl(school.website, `${label}.website`);
  // Age/address are written only from the school's own page; unknown stays absent (shown as 查無).
  if (school.age_group !== undefined && (!Array.isArray(school.age_group) || school.age_group.length === 0
    || school.age_group.some((g) => !['adult', 'teen', 'child', 'family'].includes(g)))) {
    errors.push(`${label}.age_group 只能是 adult/teen/child/family 的非空陣列`);
  }
  if (school.min_age !== undefined && !(Number.isInteger(school.min_age) && school.min_age >= 3 && school.min_age <= 30)) {
    errors.push(`${label}.min_age 必須是 3–30 的整數`);
  }
  if (school.verified_at !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(school.verified_at)) {
    errors.push(`${label}.verified_at 必須為 YYYY-MM-DD`);
  }
}
{
  const evidence = parsed.get(join(dataRoot, 'school_sources.json')) ?? {};
  for (const s of schools) {
    for (const f of ['age_group', 'min_age', 'address']) {
      if (s[f] !== undefined && !evidence[s.id]?.[f]) errors.push(`schools.json ${s.id}.${f} 沒有 school_sources.json 證據`);
    }
  }
}

// Fields filled from a school's own website must keep their evidence (url + fetch date + quote).
const schoolSources = parsed.get(join(dataRoot, 'school_sources.json')) ?? {};
for (const [id, fields] of Object.entries(schoolSources)) {
  const school = schools.find((s) => s.id === id);
  if (!school) { errors.push(`school_sources.json 引用不存在的學校：${id}`); continue; }
  for (const [field, entry] of Object.entries(fields)) {
    if (!school[field]) errors.push(`school_sources.json.${id}.${field} 有來源但 schools.json 該欄位是空的`);
    // A field holds one evidence page, or an array when several offers (telc, TestDaF) each need one.
    const pages = Array.isArray(entry) ? entry : [entry];
    if (pages.length === 0) errors.push(`school_sources.json.${id}.${field} 是空陣列`);
    for (const [i, ev] of pages.entries()) {
      const label = `school_sources.json.${id}.${field}${Array.isArray(entry) ? `[${i}]` : ''}`;
      validUrl(ev?.url, `${label}.url`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(ev?.fetched ?? '')) errors.push(`${label}.fetched 必須為 YYYY-MM-DD`);
      requiredString(ev?.quote, `${label}.quote`);
      if (Array.isArray(entry) && entry.length > 1) requiredString(ev?.label, `${label}.label`);
    }
  }
}

const universities = parsed.get(join(dataRoot, 'universities.json')) ?? [];
const universityIds = new Set();
for (const [index, uni] of universities.entries()) {
  const label = `universities.json[${index}]`;
  for (const field of ['id', 'name_de', 'land', 'type', 'carrier', 'updated_at']) requiredString(uni[field], `${label}.${field}`);
  if (universityIds.has(uni.id)) errors.push(`${label} ID 重複：${uni.id}`);
  universityIds.add(uni.id);
  // Every school needs a Chinese name; ones we translated ourselves must say so (not official).
  requiredString(uni.name_zh, `${label}.name_zh`);
  if (!['wikidata', 'self'].includes(uni.name_zh_src)) errors.push(`${label}.name_zh_src 必須是 wikidata 或 self`);
  if (!/^\d{4}-\d{2}$/.test(uni.updated_at ?? '')) errors.push(`${label}.updated_at 必須為 YYYY-MM`);
  if (uni.website) validUrl(uni.website, `${label}.website`);
}
if (universities.length < 300) errors.push(`universities.json 只有 ${universities.length} 筆，疑似抓取不完整（預期約 420）`);

const announcements = parsed.get(join(dataRoot, 'announcements.json')) ?? [];
const announcementIds = new Set();
for (const [index, item] of announcements.entries()) {
  requiredString(item.id, `announcements.json[${index}].id`);
  if (announcementIds.has(item.id)) errors.push(`announcements.json[${index}] ID 重複：${item.id}`);
  announcementIds.add(item.id);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(item.date ?? '')) errors.push(`announcements.json[${index}].date 必須為 YYYY-MM-DD`);
}

const recommendationIds = new Set();
for (const [file, items] of parsed.entries()) {
  if (!file.includes(`${join('data', 'recommendations')}`)) continue;
  if (!Array.isArray(items)) { errors.push(`${relative(root, file)} 必須是陣列`); continue; }
  for (const [index, item] of items.entries()) {
    const label = `recommendations/${basename(file)}[${index}]`;
    for (const field of ['id', 'category', 'title', 'summary', 'updated_at']) requiredString(item[field], `${label}.${field}`);
    if (recommendationIds.has(item.id)) errors.push(`${label} ID 跨檔案重複：${item.id}`);
    recommendationIds.add(item.id);
    if (item.points !== undefined && (!Array.isArray(item.points) || item.points.some((point) => typeof point !== 'string' || !point.trim()))) errors.push(`${label}.points 若提供，必須是文字陣列`);
    if (!Array.isArray(item.tags) || item.tags.some((tag) => typeof tag !== 'string')) errors.push(`${label}.tags 必須是文字陣列`);
    validUrl(item.url, `${label}.url`);
    if (!/^\d{4}-\d{2}(?:-\d{2})?$/.test(item.updated_at ?? '')) errors.push(`${label}.updated_at 格式錯誤`);
    if (item.affiliate !== undefined && typeof item.affiliate !== 'boolean') errors.push(`${label}.affiliate 必須是 true/false（聯盟連結要能被標示，見 /disclosure）`);
    checkPlanFacts(item, label);
  }
}

// Plan/price facts (rules: src/data/planFactRules.json, the single owner shared with the page).
// Only the listed categories may carry facts; every fact needs a date + source, no promo/ranking wording.
function checkPlanFacts(item, label) {
  if (item.facts === undefined) return;
  const allowed = planFactRules.labelsByCategory[item.category];
  if (!allowed) { errors.push(`${label}.facts 此分類（${item.category}）不得寫價格或方案事實`); return; }
  if (!Array.isArray(item.facts) || item.facts.length === 0) { errors.push(`${label}.facts 必須是非空陣列`); return; }
  const banned = new RegExp(planFactRules.bannedPattern, 'i');
  for (const [i, f] of item.facts.entries()) {
    const fl = `${label}.facts[${i}]`;
    if (!allowed.includes(f?.label)) errors.push(`${fl}.label「${f?.label}」不在 ${item.category} 允許的標籤：${allowed.join('、')}`);
    requiredString(f?.value, `${fl}.value`);
    if (banned.test(`${f?.label ?? ''} ${f?.value ?? ''}`)) errors.push(`${fl} 含促銷或評比字樣（只收非促銷的公開標價）：${f?.value}`);
    if (f?.price_kind !== undefined && !['fixed', 'from'].includes(f.price_kind)) errors.push(`${fl}.price_kind 只能是 fixed 或 from`);
    validUrl(f?.source_url, `${fl}.source_url`);
    if (!['official', 'archive'].includes(f?.source_type)) errors.push(`${fl}.source_type 只能是 official 或 archive`);
    else if (f.source_type === 'archive' && !/^https?:\/\/web\.archive\.org\//.test(f.source_url ?? '')) errors.push(`${fl} 存檔來源網址必須是 web.archive.org`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f?.verified_at ?? '')) errors.push(`${fl}.verified_at 必須為 YYYY-MM-DD（撰寫日期）`);
    else if (new Date(`${f.verified_at}T00:00:00Z`) > new Date()) errors.push(`${fl}.verified_at 不可是未來日期（以 UTC 日期為準）`);
  }
}

// Link-check evidence (scripts/verify_recommendation_sources.py) must cover exactly the live resource ids,
// so a new or deleted card forces a re-run instead of silently going unchecked.
const recSources = parsed.get(join(dataRoot, 'recommendation_sources.json')) ?? {};
for (const id of recommendationIds) if (!recSources[id]) errors.push(`recommendation_sources.json 缺少資源 ${id} 的連結檢查紀錄（跑 scripts/verify_recommendation_sources.py --write）`);
for (const id of Object.keys(recSources)) if (!recommendationIds.has(id)) errors.push(`recommendation_sources.json 含已不存在的資源 ${id}`);

// Board community list may only point at already-verified resource entries.
const community = parsed.get(join(dataRoot, 'community-links.json'));
for (const id of community?.recommendation_ids ?? []) {
  if (!recommendationIds.has(id)) errors.push(`community-links.json 引用不存在的資源 ID：${id}`);
}

const support = parsed.get(join(dataRoot, 'support.json'));
if (!Array.isArray(support?.channels)) errors.push('support.json.channels 必須是陣列');
for (const [index, channel] of (support?.channels ?? []).entries()) {
  for (const field of ['id', 'label', 'url']) requiredString(channel[field], `support.json.channels[${index}].${field}`);
  validUrl(channel.url, `support.json.channels[${index}].url`);
}

// Each FAQ question has its own page at /faq/<id>; ids are URLs, so keep them
// unique, lowercase-ascii and stable (renaming one breaks shared links).
const faqIds = new Set();
const faqWithoutSources = [];
for (const [index, item] of (parsed.get(join(dataRoot, 'faq.json')) ?? []).entries()) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.id ?? '')) errors.push(`faq.json[${index}].id 必須是小寫英數與連字號（作為 /faq/<id> 網址）`);
  if (faqIds.has(item.id)) errors.push(`faq.json[${index}] ID 重複：${item.id}`);
  faqIds.add(item.id);
  requiredString(item.q, `faq.json[${index}].q`);
  // Optional provenance: shown on the page and used as sitemap lastmod only when present.
  if (item.updated_at !== undefined && !/^\d{4}-\d{2}(?:-\d{2})?$/.test(item.updated_at)) {
    errors.push(`faq.json[${index}].updated_at 必須是 YYYY-MM 或 YYYY-MM-DD`);
  }
  for (const [i, s] of (item.sources ?? []).entries()) {
    requiredString(s.name, `faq.json[${index}].sources[${i}].name`);
    validUrl(s.url, `faq.json[${index}].sources[${i}].url`);
  }
  if (!item.sources?.length) faqWithoutSources.push(item.id);
}

if (errors.length) {
  console.error(`內容資料檢查失敗（${errors.length} 項）：\n- ${errors.join('\n- ')}`);
  process.exit(1);
}
console.log(`內容資料檢查通過：${schools.length} 所語校、${announcements.length} 則公告、${recommendationIds.size} 筆推薦。`);
// Not a failure: the SEO plan's PR4 fills these in from official pages.
if (faqWithoutSources.length) console.log(`常見問答缺官方來源（${faqWithoutSources.length} 題，找到官方原文前不顯示來源、也不更新 updated_at）：${faqWithoutSources.join('、')}`);
