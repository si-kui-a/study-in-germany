"""Usage: python -I -X utf8 scripts/verify_recommendation_sources.py [--write] [category ...]
Why: every recommendation card claims facts (summary/points) about an official site. Reachability alone
is not verification, so this records, per item, what the site really returned (status, final host,
title) and which concrete tokens in the card (numbers) the page text does NOT contain. Zero-AI pass;
a human reviews the flagged items. Never edits recommendations/*.json.
--write stores src/data/recommendation_sources.json (id -> evidence); default only prints."""
import json, pathlib, re, sys, time, html, datetime, urllib.error, urllib.request, urllib.parse, concurrent.futures as cf

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / 'src' / 'data' / 'recommendations'
OUT = ROOT / 'src' / 'data' / 'recommendation_sources.json'
UA = {'User-Agent': 'Mozilla/5.0 (compatible; research-bot)', 'Accept-Language': 'de,en;q=0.8,zh-TW;q=0.5'}
args = [a for a in sys.argv[1:] if not a.startswith('--')]
WRITE = '--write' in sys.argv


def get(url):
    """Return (final_url, status, html). status 0 = unreachable. Backoff retry on transient errors."""
    last = 0
    for i in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=20) as r:
                if 'html' not in (r.headers.get('Content-Type') or ''):
                    return r.geturl(), r.status, ''
                b = r.read(1_500_000)
                return r.geturl(), r.status, b.decode(r.headers.get_content_charset() or 'utf-8', errors='replace')
        except urllib.error.HTTPError as e:
            last = e.code
            if e.code in (403, 404, 410):
                break
        except Exception:
            last = 0
        time.sleep(1 + i * 2)
    return url, last, ''


def plain(raw):
    raw = re.sub(r'(?is)<(script|style|noscript|svg).*?</\1>', ' ', raw)
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', raw)))


def host(u):
    return urllib.parse.urlparse(u).netloc.lower().removeprefix('www.')


def numbers(item):
    """Concrete checkable tokens: numbers of 2+ digits quoted in the card."""
    text = ' '.join([item.get('summary', ''), *item.get('points', []), item.get('detail', '')])
    return set(re.findall(r'\d[\d.,]*\d', text))


def check(item):
    final, status, raw = get(item['url'])
    text = plain(raw)
    title = re.search(r'(?is)<title[^>]*>(.*?)</title>', raw)
    ev = {
        'url': item['url'], 'final_url': final, 'status': status,
        'fetched': datetime.date.today().isoformat(),
        'title': re.sub(r'\s+', ' ', html.unescape(title.group(1))).strip()[:120] if title else '',
        'host_changed': bool(status) and host(final) != host(item['url']),
    }
    if status == 200 and text:
        ev['missing_numbers'] = sorted(n for n in numbers(item) if n not in text)
    return item['id'], item['category'], ev


items = []
for f in sorted(DATA.glob('*.json')):
    if args and f.stem not in args:
        continue
    items += json.load(open(f, encoding='utf-8'))

with cf.ThreadPoolExecutor(8) as ex:
    results = list(ex.map(check, items))

out = {}
for iid, cat, ev in results:
    out[iid] = ev
    flags = []
    if ev['status'] != 200:
        flags.append(f"HTTP {ev['status'] or 'unreachable'}")
    if ev['host_changed']:
        flags.append(f"host->{host(ev['final_url'])}")
    if ev.get('missing_numbers'):
        flags.append('numbers not on page: ' + ','.join(ev['missing_numbers'][:6]))
    if flags:
        print(f"{cat}/{iid}: {'; '.join(flags)}")
ok = sum(1 for e in out.values() if e['status'] == 200 and not e['host_changed'])
print(f'checked {len(out)}; clean {ok}; flagged {len(out) - ok} (status/host only)')
if WRITE:
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print('wrote', OUT.name)
