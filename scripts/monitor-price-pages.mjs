// Flags price/plan facts whose source page changed, so a human re-checks them. Compares a content hash only:
// no price is extracted, no AI. A page that cannot be compared (403, robots, different on every load) is
// listed as 無法自動偵測 rather than silently counted as unchanged.
//
// Baseline = {url: {hash, verified_at}} kept in the Actions cache, because the hash depends on where the
// page is fetched from. Bumping a fact's verified_at (the reviewed PR after re-checking) takes a new baseline.
// Run with --max-http-header-size=65536: lidl.de sends more than Node's default 16 KB of headers.
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { pageText, robotsAllows } from './monitor-sources.mjs';

const DATA = fileURLToPath(new URL('../src/data/recommendations', import.meta.url));
const STATE = fileURLToPath(new URL('../.cache/price-page-state.json', import.meta.url));
const UA = 'study-in-germany-source-monitor (+https://si-kui-a.github.io/study-in-germany/)';
const FAILURES_BEFORE_REPORT = 2;
const UNSTABLE = '頁面每次載入內容都不同';
const MIN_TEXT = 200; // shorter means a block page or a script-only shell, which would "never change"

/** An archived copy never changes, so watch the live page it was taken from. */
export const liveUrl = (url) => url.replace(/^https?:\/\/web\.archive\.org\/web\/\d+[a-z_]*\//, '');

/** Unique watched pages with the newest verified_at and the card ids that quote them. */
export function collectPages(items) {
  const pages = new Map();
  for (const item of items) {
    for (const fact of item.facts ?? []) {
      const url = liveUrl(fact.source_url);
      const page = pages.get(url) ?? { url, verified_at: '', ids: [] };
      if (fact.verified_at > page.verified_at) page.verified_at = fact.verified_at;
      if (!page.ids.includes(item.id)) page.ids.push(item.id);
      pages.set(url, page);
    }
  }
  return [...pages.values()];
}

/** Pure decision step, kept separate so tests need no network. */
export function evaluate(pages, results, state) {
  const out = { changed: [], failing: [], undetectable: [], baselined: [], next: {} };
  for (const page of pages) {
    const r = results[page.url];
    const prev = state[page.url] ?? {};
    const fresh = prev.verified_at !== page.verified_at;
    if (r.error) {
      const failures = (prev.failures ?? 0) + 1;
      out.next[page.url] = { ...prev, failures };
      if (failures >= FAILURES_BEFORE_REPORT) out.failing.push({ ...page, reason: r.error });
    } else if (r.undetectable || (prev.unstable && !fresh)) {
      // A rotating page can give the same text twice by luck, so once seen unstable it stays listed.
      out.next[page.url] = r.unstable ? { hash: prev.hash, verified_at: page.verified_at, unstable: true, failures: 0 } : { ...prev, failures: 0 };
      out.undetectable.push({ ...page, reason: r.undetectable ?? UNSTABLE });
    } else if (fresh || !prev.hash) {
      out.next[page.url] = { hash: r.hash, verified_at: page.verified_at, failures: 0 };
      out.baselined.push(page);
    } else {
      // The old hash stays until a human bumps verified_at, so a change is reported until re-checked.
      out.next[page.url] = { ...prev, failures: 0 };
      if (prev.hash !== r.hash) out.changed.push(page);
    }
  }
  return out;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function get(url) {
  return fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(20000) });
}

async function check(url) {
  const { origin, pathname } = new URL(url);
  const robots = await get(`${origin}/robots.txt`).then((r) => (r.ok ? r.text() : '')).catch(() => '');
  if (!robotsAllows(robots, pathname)) return { undetectable: 'robots.txt 不允許擷取' };
  try {
    const hashes = [];
    for (let i = 0; i < 2; i++) {
      if (i) await sleep(3000);
      const res = await get(url);
      if (res.status === 403) return { undetectable: 'HTTP 403（網站擋自動抓取）' };
      if (!res.ok) return { error: `HTTP ${res.status}` };
      const text = pageText(await res.text());
      if (text.length < MIN_TEXT) return { undetectable: '頁面沒有可比對的文字' };
      hashes.push(createHash('sha256').update(text).digest('hex'));
    }
    return hashes[0] === hashes[1] ? { hash: hashes[0] } : { undetectable: UNSTABLE, unstable: true };
  } catch (e) {
    return { error: e.cause?.code ?? e.message };
  }
}

async function main() {
  const items = [];
  for (const name of (await readdir(DATA)).filter((n) => n.endsWith('.json'))) {
    const json = JSON.parse(await readFile(join(DATA, name), 'utf8'));
    if (Array.isArray(json)) items.push(...json);
  }
  const pages = collectPages(items);
  const state = JSON.parse(await readFile(STATE, 'utf8').catch(() => '{}'));
  const results = {};
  for (const page of pages) results[page.url] = await check(page.url);
  const r = evaluate(pages, results, state);
  await mkdir(dirname(STATE), { recursive: true });
  await writeFile(STATE, JSON.stringify(r.next, null, 2));

  const line = (label, p) => console.log(`${label} ${p.url}（${p.ids.join('、')}；撰寫日 ${p.verified_at}）${p.reason ? `：${p.reason}` : ''}`);
  r.changed.forEach((p) => line('頁面有變動，待複查', p));
  r.failing.forEach((p) => line('連續抓取失敗', p));
  r.undetectable.forEach((p) => line('無法自動偵測', p));
  console.log(`價格頁監測：${pages.length} 頁，${r.changed.length} 變動、${r.failing.length} 連續失敗、${r.undetectable.length} 無法自動偵測、${r.baselined.length} 新建基準。`);
  if (r.changed.length || r.failing.length) process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
