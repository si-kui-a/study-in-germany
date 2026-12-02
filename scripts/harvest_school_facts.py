"""Usage: python -I -X utf8 scripts/harvest_school_facts.py OUT.json
Why: a home page rarely holds founding year / housing / exam-centre facts; they sit on a few
sub-pages. This zero-AI pass follows same-site links whose text/URL names the topic, then applies
STRICT regexes. Output is candidates with quote + url for human review; it never writes schools.json.
Chain-brand years ("Seit 2003" on every branch) and "we look for host families" lines still show up
as candidates, so a human must filter them."""
import json, pathlib, re, sys, time, html, datetime, urllib.request, urllib.parse, concurrent.futures as cf

SRC = pathlib.Path(__file__).resolve().parent.parent / 'src' / 'data' / 'schools.json'
OUT = sys.argv[1]
schools = json.load(open(SRC, encoding='utf-8'))
TOPIC = re.compile(r'(unterkunft|wohnen|accommodation|housing|homestay|gastfamil|ueber-uns|über-uns|about|geschichte|history|unternehmen|pr(ue|ü)fung|exam|testdaf|telc)', re.I)
MAX_PAGES = 6

def get(url):
    for i in range(2):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (compatible; research-bot)', 'Accept-Language': 'de,en;q=0.8'})
            with urllib.request.urlopen(req, timeout=20) as r:
                if 'html' not in (r.headers.get('Content-Type') or ''):
                    return r.geturl(), ''
                b = r.read(1_200_000)
                return r.geturl(), b.decode(r.headers.get_content_charset() or 'utf-8', errors='replace')
        except Exception:
            time.sleep(1 + i)
    return url, ''

def lines(raw):
    raw = re.sub(r'(?is)<(script|style|noscript|svg).*?</\1>', ' ', raw)
    raw = re.sub(r'(?i)<(br|/p|/div|/li|/h\d|/tr|/section)[^>]*>', '\n', raw)
    raw = re.sub(r'<[^>]+>', ' ', raw)
    for ln in html.unescape(raw).split('\n'):
        ln = re.sub(r'\s+', ' ', ln).strip()
        if 15 < len(ln) < 350:
            yield ln

def links(base, raw):
    host = urllib.parse.urlparse(base).netloc.replace('www.', '')
    seen = []
    for m in re.finditer(r'(?is)<a\s[^>]*href="([^"#]+)"[^>]*>(.*?)</a>', raw):
        href, txt = m.group(1), re.sub(r'<[^>]+>', ' ', m.group(2))
        u = urllib.parse.urljoin(base, href)
        p = urllib.parse.urlparse(u)
        if p.scheme not in ('http', 'https') or p.netloc.replace('www.', '') != host:
            continue
        if re.search(r'\.(pdf|jpg|png|zip)$', p.path, re.I):
            continue
        if TOPIC.search(p.path + ' ' + txt) and u not in seen:
            seen.append(u)
    return seen[:MAX_PAGES]

YEAR = re.compile(r'(?:gegr[uü]ndet|seit|since|founded|established|gr[uü]ndung)\D{0,25}?\b((?:19[0-9]\d)|(?:20[0-2]\d))\b', re.I)
HOUSE = re.compile(r'(unterkunft|gastfamilie|wohnheim|accommodation|homestay|host famil|student residence|studentenwohn|apartment)', re.I)
HOUSE_YES = re.compile(r'(vermitteln|organisier|bieten wir|bieten an|buchen|help|offer|arrange|book|provide|we can|assist|support|verm[iı]ttl)', re.I)
HOUSE_NO = re.compile(r'(gesucht|suchen|become a host|werden sie|werde|host families wanted|jugend|young learners|junior|kinder)', re.I)
EXAM = re.compile(r'(telc|testdaf|\bDSH\b|goethe)', re.I)
EXAM_YES = re.compile(r'(pr[uü]fungszentrum|exam cent|testzentrum|lizenz|licensed|officially|offizielle|autorisiert|authori[sz]ed|pr[uü]fungsort|pr[uü]fung(en)? (bei uns|an unserer)|exams? (at|in) our)', re.I)

def work(s):
    url = s.get('website')
    if not url:
        return s['id'], None
    final, body = get(url)
    if not body:
        return s['id'], None
    pages = {final: body}
    for u in links(final, body):
        time.sleep(0.4)
        f, b = get(u)
        if b:
            pages[f] = b
    out = {'founded': [], 'accommodation': [], 'exam': []}
    for u, b in pages.items():
        for ln in lines(b):
            m = YEAR.search(ln)
            if m:
                out['founded'].append({'year': int(m.group(1)), 'url': u, 'quote': ln})
            if HOUSE.search(ln) and HOUSE_YES.search(ln) and not HOUSE_NO.search(ln):
                out['accommodation'].append({'url': u, 'quote': ln})
            if EXAM.search(ln) and EXAM_YES.search(ln):
                out['exam'].append({'url': u, 'quote': ln})
    for k in out:
        out[k] = out[k][:4]
    out['pages'] = len(pages)
    out['fetched'] = datetime.date.today().isoformat()
    return s['id'], out

with cf.ThreadPoolExecutor(5) as ex:
    res = {k: v for k, v in ex.map(work, schools) if v}
json.dump(res, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('schools with pages:', len(res), 'total pages:', sum(v['pages'] for v in res.values()))
