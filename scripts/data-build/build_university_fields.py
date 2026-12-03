"""Collect subject-area evidence for each university from the school's OWN public website.

Why: DAAD's programme database is copyrighted with no reuse licence, so department tags come from each
school's official site instead. Wikidata P101 covers only ~12 of 420 schools, so it is not used.
How (no AI, stdlib only): fetch the homepage plus up to 3 same-site "Studium / Fakultäten / Fachbereiche"
pages, read only link texts and headings (not body text, to avoid news noise), match them against the
keyword table below, and keep the URL of the page where each area was seen. Schools whose robots.txt
disallows us, or whose site cannot be read, get status != "ok" and show as "待補" - nothing is guessed.
Output: university_fields_cache.json (id -> result), merged into universities.json by build_universities.py.
Usage: python scripts/data-build/build_university_fields.py [--limit N] [--only ID,ID]
"""
import json
import re
import sys
import time
import urllib.parse
import urllib.request
import urllib.robotparser
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from pathlib import Path

HERE = Path(__file__).resolve().parent
UNIS = HERE.parents[1] / "src" / "data" / "universities.json"
CACHE = HERE / "university_fields_cache.json"
UA = "sig-univ-data/0.1 (study-in-germany site data build; reads public faculty pages only)"
MAX_BYTES = 600_000

# area id -> regex over link texts / headings (German + English). Single owner of the area list;
# labels live in src/lib/universityTags.ts and a test checks both sides use the same ids.
# Generic words that also appear in site chrome (Geschichte der Uni, Medien = press, Corporate Design,
# Environment, Continuing Education) are deliberately left out to keep false positives down.
AREAS = {
    "eng": r"ingenieur|maschinenbau|elektrotechnik|verfahrenstechnik|engineering|mechatronik",
    "cs": r"informatik|computer science|data science|artificial intelligence",
    "nat": r"physik|chemie|biologie|mathematik|geowissenschaft|naturwissenschaft|natural sciences|life sciences",
    "med": r"medizin|pharmazie|pflege|therapie|health sciences|medicine",
    "soc": r"sozialwissenschaft|soziologie|politikwissenschaft|psychologie|soziale arbeit|social sciences|psychology",
    "biz": r"betriebswirtschaft|wirtschaftswissenschaft|rechtswissenschaft|jura\b|business administration|economics|\blaw\b",
    "hum": r"geisteswissenschaft|philosophie|geschichtswissenschaft|philologie|sprachwissenschaft|kulturwissenschaft|humanities",
    "art": r"bildende kunst|gestaltung|musik|\bfilm|architektur|medienwissenschaft|fine arts|\bmusic\b|\bdesign studies",
    "edu": r"lehramt|pädagogik|erziehungswissenschaft|bildungswissenschaft|teacher education",
    "theo": r"theologie|theology",
    "agri": r"agrarwissenschaft|agrar|forstwissenschaft|landschaftsarchitektur|ernährungswissenschaft|agricultur",
}
AREA_RX = {k: re.compile(v, re.I) for k, v in AREAS.items()}
NAV_RX = re.compile(r"studium|studieren|studiengäng|studienangebot|fakultät|fachbereich|fachgebiet|departments?|"
                    r"faculties|study|studies|degree|programmes?|programs?\b", re.I)

# Second kind of evidence: what the school's own site says about degree levels, scholarships and Taiwan.
# Each id -> (regex over link text/heading, whether the link href is searched too). They record only that
# the site shows such a page or word, with the URL as proof; they never claim eligibility or availability.
SIGNALS = {
    "bachelor": (r"bachelor|grundständig|undergraduate|\bB\.\s?(?:Sc|A|Eng|Ed)\b", False),
    "master": (r"master(?!plan|class)|postgraduate|\bM\.\s?(?:Sc|A|Eng|Ed)\b", False),
    # teaching language: English-taught programme pages / German-language programme pages
    "lang_en": (r"english[- ]taught|englischsprachig|taught in english|in english\b|programmes? in english|international (?:master|bachelor|degree|programmes?|programs?)|english[- ]language (?:programmes?|programs?|degree)", False),
    "grant": (r"stipendi|scholarship|studienfinanzierung|finanzierung des studiums|funding opportunit|förderung für|fellowship", False),
    # fee page: evidence URL only (amounts differ per state/programme, so none is parsed or guessed)
    "tuition": (r"studiengebühr|tuition fee|studiengebuehr|gebührenordnung", False),
    "taiwan": (r"\btaiwan\b|taipei|臺灣|台灣", True),
}
SIGNAL_RX = {k: (re.compile(v, re.I), href) for k, (v, href) in SIGNALS.items()}
# A scholarship link counts as "for international students" when its text or URL says so or is the English page.
INTL_RX = re.compile(r"international|incoming|ausländ|foreign|study-abroad|/en/|/english|english", re.I)
# Pages worth one extra request each for scholarship / international / partner (Taiwan) evidence.
GRANT_NAV_RX = re.compile(r"stipendi|scholarship|finanz|förder|funding|international|incoming|austausch|exchange|"
                          r"partnerhochschul|partner universit|worldwide|weltweit|gebühr|tuition", re.I)


class Page(HTMLParser):
    """Collects (text, href) of anchors and the text of headings/title."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.links, self.heads = [], []
        self._a, self._h, self._buf = None, None, []

    def handle_starttag(self, tag, attrs):
        if tag == "a":
            self._a, self._buf = dict(attrs).get("href"), []
        elif tag in ("h1", "h2", "h3", "h4", "title", "option"):
            self._h, self._buf = tag, []

    def handle_data(self, data):
        if self._a is not None or self._h is not None:
            self._buf.append(data)

    def handle_endtag(self, tag):
        text = " ".join("".join(self._buf).split())
        if tag == "a" and self._a is not None:
            self.links.append((text, self._a))
            self._a = None
        elif tag == self._h:
            self.heads.append(text)
            self._h = None


def fetch(url, tries=3):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "text/html"})
            with urllib.request.urlopen(req, timeout=20) as r:
                if "html" not in (r.headers.get("Content-Type") or ""):
                    return None
                raw = r.read(MAX_BYTES)
                return raw.decode(r.headers.get_content_charset() or "utf-8", errors="replace")
        except Exception as e:  # exponential backoff; 4xx other than 429 will not improve
            if getattr(e, "code", 0) in (401, 403, 404, 410):
                return None
            time.sleep(2 ** (i + 1))
    return None


def allowed(rp, url):
    try:
        return rp.can_fetch(UA, url)
    except Exception:
        return False


def scan(uni):
    site = uni["website"]
    if not site:
        return {"status": "no-website", "areas": {}}
    root = "{0.scheme}://{0.netloc}".format(urllib.parse.urlparse(site))
    rp = urllib.robotparser.RobotFileParser()
    try:
        rp.parse((fetch(root + "/robots.txt") or "").splitlines())
    except Exception:
        pass  # unreadable robots.txt = no rules published
    if not allowed(rp, site):
        return {"status": "robots", "areas": {}}
    html = fetch(site)
    if html is None and site.rstrip("/") != root:
        # Wikidata often stores a stale deep link (/welcome, /en); the site root is the stable entry point.
        site = root + "/"
        html = fetch(site)
    if html is None:
        return {"status": "unreachable", "areas": {}, "signals": {}}
    host = urllib.parse.urlparse(site).netloc
    pages = [(site, html)]
    p0 = Page()
    p0.feed(html)
    nav, seen = [], {site}
    # faculty / degree-programme pages carry the most evidence, so they are visited first
    prio = re.compile(r"fakultät|fachbereich|studiengäng|studienangebot|faculties|departments?", re.I)
    cands = [(t, h) for t, h in p0.links if h and NAV_RX.search(t + " " + h)]
    for text, href in sorted(cands, key=lambda c: not prio.search(c[0] + " " + c[1])):
        full = urllib.parse.urljoin(site, href).split("#")[0]
        if urllib.parse.urlparse(full).netloc != host or full in seen or not allowed(rp, full):
            continue
        seen.add(full)
        nav.append(full)
        if len(nav) == 5:
            break
    # up to 4 more pages for scholarship / international / partner evidence (scholarship words first)
    grant_cands = [(t, h) for t, h in p0.links if h and GRANT_NAV_RX.search(t + " " + h)]
    n_before = len(nav)
    for text, href in sorted(grant_cands, key=lambda c: not SIGNAL_RX["grant"][0].search(c[0])):
        full = urllib.parse.urljoin(site, href).split("#")[0]
        if urllib.parse.urlparse(full).netloc != host or full in seen or not allowed(rp, full):
            continue
        seen.add(full)
        nav.append(full)
        if len(nav) == n_before + 4:
            break
    for u in nav:
        time.sleep(1)  # politeness: 1 request per second per school
        h = fetch(u)
        if h:
            pages.append((u, h))
    areas, signals = {}, {}
    for url, h in pages:
        p = Page()
        p.feed(h)
        for text in [t for t, _ in p.links] + p.heads:
            for k, rx in AREA_RX.items():
                if k not in areas and rx.search(text):
                    areas[k] = url
        for text, href in p.links + [(t, "") for t in p.heads]:
            for k, (rx, with_href) in SIGNAL_RX.items():
                if rx.search(text) or (with_href and rx.search(href or "")):
                    signals.setdefault(k, url)
                    # a scholarship page aimed at international students is its own, stronger signal
                    if k == "grant" and INTL_RX.search(text + " " + (href or "")):
                        signals.setdefault("grant_intl", url)
    return {"status": "ok", "areas": areas, "signals": signals}


def main():
    args = sys.argv[1:]
    unis = json.loads(UNIS.read_text(encoding="utf-8"))
    if "--only" in args:
        want = set(args[args.index("--only") + 1].split(","))
        unis = [u for u in unis if u["id"] in want]
    if "--limit" in args:
        unis = unis[: int(args[args.index("--limit") + 1])]
    cache = json.loads(CACHE.read_text(encoding="utf-8")) if CACHE.exists() else {}
    with ThreadPoolExecutor(max_workers=8) as ex:
        for u, res in zip(unis, ex.map(scan, unis)):
            res["checked"] = time.strftime("%Y-%m-%d")
            cache[u["id"]] = res
    CACHE.write_text(json.dumps(dict(sorted(cache.items())), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    stat = {}
    for r in cache.values():
        stat[r["status"]] = stat.get(r["status"], 0) + 1
    print(stat, "with >=1 area:", sum(1 for r in cache.values() if r["areas"]))
    for k in ("bachelor", "master", "lang_en", "grant", "grant_intl", "tuition", "taiwan"):
        print(k, sum(1 for r in cache.values() if k in r.get("signals", {})))


if __name__ == "__main__":
    sys.exit(main())
