"""Usage: python -I -X utf8 scripts/verify_school_sources.py OUT.json
Why: schools.json claims (site, address, minimum age, levels, exam-centre status) must be checked
against the school's own pages, not guessed. Zero-AI pass: fetch homepage + same-site
Impressum/Kontakt/Kurse/Prüfung pages, extract STRICT candidates with quote + url.
Never writes schools.json; a human (or the apply step) accepts candidates. Missing evidence stays
absent so the apply step can write "查無" instead of a guess."""
import json, pathlib, re, sys, time, html, datetime, urllib.error, urllib.request, urllib.parse, concurrent.futures as cf

SRC = pathlib.Path(__file__).resolve().parent.parent / 'src' / 'data' / 'schools.json'
OUT = sys.argv[1]
schools = json.load(open(SRC, encoding='utf-8'))
TOPIC = re.compile(r'(impressum|kontakt|contact|standort|location|kurse|courses|deutschkurs|pr(ue|ü)fung|exam|testdaf|telc|goethe|ueber-uns|über-uns|about|jugend|junior|erwachsene)', re.I)
MAX_PAGES = 8
UA = {'User-Agent': 'Mozilla/5.0 (compatible; research-bot)', 'Accept-Language': 'de,en;q=0.8'}


def get(url):
    """Return (final_url, status, html). Retries with backoff; status 0 = unreachable."""
    last = 0
    for i in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=20) as r:
                if 'html' not in (r.headers.get('Content-Type') or ''):
                    return r.geturl(), r.status, ''
                b = r.read(1_200_000)
                return r.geturl(), r.status, b.decode(r.headers.get_content_charset() or 'utf-8', errors='replace')
        except urllib.error.HTTPError as e:
            last = e.code
            if e.code in (403, 404, 410):
                break
        except Exception:
            last = 0
        time.sleep(1 + i * 2)
    return url, last, ''


def lines(raw):
    raw = re.sub(r'(?is)<(script|style|noscript|svg).*?</\1>', ' ', raw)
    raw = re.sub(r'(?i)<(br|/p|/div|/li|/h\d|/tr|/section)[^>]*>', '\n', raw)
    raw = re.sub(r'<[^>]+>', ' ', raw)
    for ln in html.unescape(raw).split('\n'):
        ln = re.sub(r'\s+', ' ', ln).strip()
        if 6 < len(ln) < 350:
            yield ln


def links(base, raw):
    host = urllib.parse.urlparse(base).netloc.replace('www.', '')
    seen = []
    for m in re.finditer(r'(?is)<a\s[^>]*href="([^"#]+)"[^>]*>(.*?)</a>', raw):
        u = urllib.parse.urljoin(base, m.group(1))
        p = urllib.parse.urlparse(u)
        if p.scheme not in ('http', 'https') or p.netloc.replace('www.', '') != host:
            continue
        if re.search(r'\.(pdf|jpg|png|zip)$', p.path, re.I):
            continue
        if TOPIC.search(p.path + ' ' + re.sub(r'<[^>]+>', ' ', m.group(2))) and u not in seen:
            seen.append(u)
    return seen[:MAX_PAGES]


AGE = re.compile(r'(?:ab|mindestens|über|from|minimum age(?: of)?|at least|aged?)\s*(\d{1,2})\s*(?:\+|Jahre|years|J\.)', re.I)
AGE_PLUS = re.compile(r'\b(1[0-9])\s*\+')
YOUNG = re.compile(r'(jugendliche|kinder|teenager|junior|young learners|children|schüler|ferienkurs)', re.I)
LEVEL = re.compile(r'\b([ABC][12])\b')
EXAM = re.compile(r'(goethe|telc|testdaf|\bDSH\b)', re.I)
EXAM_YES = re.compile(r'(pr[uü]fungszentrum|exam cent|testzentrum|lizenz|licensed|offizielle|autorisiert|authori[sz]ed|pr[uü]fungsort|pr[uü]fung(en)? (bei uns|an unserer)|exams? (at|in) our)', re.I)
PLZ = re.compile(r'\b(\d{5})\s+([A-ZÄÖÜ][\wäöüß\-\. ]{2,30})')


def jsonld_addresses(raw):
    out = []
    for m in re.finditer(r'(?is)<script[^>]+application/ld\+json[^>]*>(.*?)</script>', raw):
        try:
            data = json.loads(m.group(1))
        except Exception:
            continue
        stack = [data]
        while stack:
            x = stack.pop()
            if isinstance(x, list):
                stack.extend(x)
            elif isinstance(x, dict):
                if x.get('@type') == 'PostalAddress':
                    out.append({k: x.get(k) for k in ('streetAddress', 'postalCode', 'addressLocality')})
                stack.extend(v for v in x.values() if isinstance(v, (dict, list)))
    return out


def work(s):
    url = s.get('website')
    rec = {'website': url, 'fetched': datetime.date.today().isoformat()}
    if not url:
        rec['status'] = None
        return s['id'], rec
    final, status, body = get(url)
    rec.update({'status': status, 'final_url': final})
    if not body:
        return s['id'], rec
    pages = {final: body}
    for u in links(final, body):
        time.sleep(0.4)
        f, st, b = get(u)
        if b:
            pages[f] = b
    rec['pages'] = list(pages)
    addr, ages, levels, exams, young = [], [], set(), [], []
    for u, b in pages.items():
        addr += [dict(a, url=u) for a in jsonld_addresses(b)]
        for ln in lines(b):
            for m in AGE.finditer(ln):
                ages.append({'age': int(m.group(1)), 'url': u, 'quote': ln})
            for m in AGE_PLUS.finditer(ln):
                ages.append({'age': int(m.group(1)), 'url': u, 'quote': ln})
            if YOUNG.search(ln) and len(young) < 3:
                young.append({'url': u, 'quote': ln})
            if EXAM.search(ln) and EXAM_YES.search(ln):
                exams.append({'url': u, 'quote': ln})
            if re.search(r'(niveau|stufe|level|kurs)', ln, re.I):
                levels.update(LEVEL.findall(ln))
        if not addr and re.search(r'impressum|kontakt|contact', u, re.I):
            for ln in lines(b):
                m = PLZ.search(ln)
                if m:
                    addr.append({'line': ln, 'url': u})
                    break
    rec['address'] = addr[:3]
    rec['ages'] = [a for a in ages if 3 <= a['age'] <= 30][:5]
    rec['levels'] = sorted(levels)
    rec['exam_centre'] = exams[:4]
    rec['young_mentions'] = young
    return s['id'], rec


with cf.ThreadPoolExecutor(5) as ex:
    res = dict(ex.map(work, schools))
json.dump(res, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
ok = sum(1 for v in res.values() if v.get('status') == 200)
print(f'schools: {len(res)}  http200: {ok}  with address: {sum(1 for v in res.values() if v.get("address"))}  '
      f'with age: {sum(1 for v in res.values() if v.get("ages"))}')
