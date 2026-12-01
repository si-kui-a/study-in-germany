// Watches the official values our FAQ/guides quote (amounts, day limits, warning levels) and reports drift.
// Non-AI by design: each source has a regex with one capture group and the value a human last verified.
// A changed value is only reported (L2 = extract candidate for review); the baseline in
// config/source-monitoring.json changes only through a reviewed PR, never from this script.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const CONFIG = fileURLToPath(new URL('../config/source-monitoring.json', import.meta.url));
const STATE = fileURLToPath(new URL('../.cache/source-monitor-state.json', import.meta.url));
const UA = 'study-in-germany-source-monitor (+https://si-kui-a.github.io/study-in-germany/)';

export function pageText(html) {
  return html
    .replace(/<(script|style|noscript)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&euro;/g, '€')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/\s+/g, ' ');
}

/** First capture of `pattern` in the page text, digits rejoined (sites split "6<span>03</span>"). */
export function extractValue(text, pattern) {
  const m = new RegExp(pattern).exec(text);
  if (!m) return null;
  const v = m[1].trim();
  return /^[\d\s.,]+$/.test(v) ? v.replace(/\s+/g, '') : v;
}

/** Minimal robots.txt check for `User-agent: *` Disallow prefixes (enough for fetch_policy.respect_robots_txt). */
export function robotsAllows(robots, path) {
  let applies = false;
  const disallow = [];
  for (const raw of robots.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    const [key, ...rest] = line.split(':');
    const value = rest.join(':').trim();
    if (/^user-agent$/i.test(key)) applies = value === '*';
    else if (applies && /^disallow$/i.test(key) && value) disallow.push(value);
  }
  return !disallow.some((prefix) => path.startsWith(prefix));
}

/** Pure decision step, kept separate so tests need no network. */
export function evaluate(sources, results, state, failuresBeforeIssue) {
  const changed = [];
  const failing = [];
  const next = {};
  for (const source of sources) {
    const r = results[source.id];
    if (r.error) {
      next[source.id] = (state[source.id] ?? 0) + 1;
      if (next[source.id] >= failuresBeforeIssue) failing.push({ source, error: r.error, count: next[source.id] });
    } else if (r.value !== source.expected) {
      changed.push({ source, value: r.value, context: r.context });
    }
  }
  return { changed, failing, state: next };
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchText(url, timeoutMs) {
  const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

async function check(source, policy, robotsCache) {
  const url = new URL(source.url);
  if (!robotsCache.has(url.origin)) {
    robotsCache.set(url.origin, await fetchText(`${url.origin}/robots.txt`, policy.timeout_ms).catch(() => ''));
  }
  if (!robotsAllows(robotsCache.get(url.origin), url.pathname)) return { error: 'robots.txt 不允許擷取' };
  try {
    const text = pageText(await fetchText(source.url, policy.timeout_ms));
    const value = extractValue(text, source.pattern);
    if (value === null) return { error: '找不到監看文字（頁面改版或被擋）' };
    const at = text.search(new RegExp(source.pattern));
    return { value, context: text.slice(Math.max(0, at - 80), at + 160).trim() };
  } catch (e) {
    return { error: e.message };
  }
}

async function main() {
  const config = JSON.parse(await readFile(CONFIG, 'utf8'));
  const policy = config.fetch_policy;
  const sources = config.sources ?? [];
  const state = JSON.parse(await readFile(STATE, 'utf8').catch(() => '{}'));
  const robotsCache = new Map();
  const results = {};
  for (const [i, source] of sources.entries()) {
    if (i) await sleep(policy.request_interval_ms);
    results[source.id] = await check(source, policy, robotsCache);
  }
  const { changed, failing, state: next } = evaluate(sources, results, state, policy.consecutive_failures_before_issue);
  await mkdir(dirname(STATE), { recursive: true });
  await writeFile(STATE, JSON.stringify(next, null, 2));

  for (const c of changed) {
    console.log(`變動 [${c.source.level}] ${c.source.id}：${c.source.expected} → ${c.value}`);
    console.log(`  來源：${c.source.url}`);
    console.log(`  影響：${c.source.used_in.join('、')}`);
    console.log(`  原文：…${c.context}…`);
  }
  for (const f of failing) console.log(`擷取失敗（連續 ${f.count} 次）${f.source.id}：${f.error} ${f.source.url}`);
  const pending = sources.length - changed.length - Object.values(results).filter((r) => r.error).length;
  console.log(`來源監測：${sources.length} 個來源，${pending} 個與已核對值相同，${changed.length} 個變動，${failing.length} 個連續失敗。`);
  if (changed.length || failing.length) process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
