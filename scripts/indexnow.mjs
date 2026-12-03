// Resubmit every sitemap URL to IndexNow (Bing/Yandex). Dry run by default: it only prints what
// would be sent. Pass --send to actually POST (an external call, so a human decides when).
// Key file: public/<key>.txt whose content equals the key; it is served at SITE_URL<key>.txt.
import { readFileSync, readdirSync } from 'node:fs';
import { SITE_URL } from '../site.config.mjs';

const keyFile = readdirSync('public').find((f) => /^[0-9a-f]{32}\.txt$/.test(f));
if (!keyFile) throw new Error('no IndexNow key file in public/');
const key = keyFile.replace('.txt', '');
if (readFileSync(`public/${keyFile}`, 'utf8').trim() !== key) throw new Error('key file content does not match its name');

const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
const urlList = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
if (urlList.length === 0) throw new Error('dist/sitemap.xml has no URLs (run npm run build first)');

const body = { host: new URL(SITE_URL).host, key, keyLocation: `${SITE_URL}${keyFile}`, urlList };
console.log(`IndexNow: ${urlList.length} URLs, host ${body.host}`);
if (!process.argv.includes('--send')) {
  console.log('dry run; add --send to submit');
  process.exit(0);
}
const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify(body),
});
console.log(`IndexNow response: ${res.status}`);
if (res.status !== 200 && res.status !== 202) process.exit(1);
