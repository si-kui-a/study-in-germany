"""Collect subject-area evidence for each university from the school's OWN public website.

Why: DAAD's programme database is copyrighted with no reuse licence, so department tags come from each
school's official site instead. Wikidata P101 covers only ~12 of 420 schools, so it is not used.
How (no AI, stdlib only): fetch the homepage plus up to 3 same-site "Studium / Fakultäten / Fachbereiche"
pages, read only link texts and headings (not body text, to avoid news noise), match them against the
keyword table below, and keep the URL the matching link points to (the department / programme page
itself; a heading-only match falls back to the page where it was seen). Schools whose robots.txt
disallows us, or whose site cannot be read, get status != "ok" and show as "待補" - nothing is guessed.
Output: university_fields_cache.json (id -> result), merged into universities.json by build_universities.py.
Usage: python scripts/data-build/build_university_fields.py [--limit N] [--only ID,ID]
"""
import faulthandler
import json
import re
import subprocess
import sys
import time
import urllib.parse
import urllib.request
import urllib.robotparser
from concurrent.futures import ThreadPoolExecutor, as_completed
from html.parser import HTMLParser
from pathlib import Path

HERE = Path(__file__).resolve().parent
UNIS = HERE.parents[1] / "src" / "data" / "universities.json"
CACHE = HERE / "university_fields_cache.json"
UA = "sig-univ-data/0.1 (study-in-germany site data build; reads public faculty pages only)"
MAX_BYTES = 600_000
SCHOOL_BUDGET_S = 120  # wall-clock cap for the extra page fetches of one school
SAVE_EVERY = 25  # progress is printed this often (the cache itself is saved after every school)
STALL_S = 120  # --watch: no cache change for this long = the crawl is stuck
STALL_STRIKES = 3  # --watch: a school still in flight at this many stalls is recorded as 'timeout'
INFLIGHT = HERE / ".fields_inflight.json"  # ids being scanned right now (written by the worker, read by --watch)
_NO_WINDOW = subprocess.CREATE_NO_WINDOW if hasattr(subprocess, "CREATE_NO_WINDOW") else 0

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

# Finer tags under each area: subject id -> (area id, regex over link text). Each subject keeps its OWN link
# (the department / programme page), so a card can say "Informatik -> that school's Informatik page".
# Labels live in src/lib/universityTags.ts (SUBJECT_LABEL); a test checks ids and parent areas on both sides.
SUBJECTS = {
    "mech": ("eng", r"maschinenbau|mechanical engineering|fahrzeugtechnik"),
    "elec": ("eng", r"elektrotechnik|electrical engineering|informationstechnik|nachrichtentechnik"),
    "civil": ("eng", r"bauingenieur|civil engineering|bauwesen|geodäsie"),
    "proc": ("eng", r"verfahrenstechnik|chemical engineering|chemieingenieur|werkstoff|materials science"),
    "mecha": ("eng", r"mechatronik|mechatronics|automatisierung|robotik|robotics"),
    "wing": ("eng", r"wirtschaftsingenieur|industrial engineering"),
    "inf": ("cs", r"informatik|computer science|software engineering"),
    "ds": ("cs", r"data science|artificial intelligence|künstliche intelligenz|machine learning"),
    "phys": ("nat", r"physik|physics"),
    "chem": ("nat", r"chemie|chemistry"),
    "bio": ("nat", r"biologie|biology|life sciences|biotechnolog"),
    "math": ("nat", r"mathematik|mathematics|statistik"),
    "geo": ("nat", r"geowissenschaft|geoscience|geologie|geographie|umweltwissenschaft"),
    "medi": ("med", r"medizin|medicine|zahnmedizin"),
    "pharm": ("med", r"pharmazie|pharmac"),
    "care": ("med", r"pflege|therapie|health sciences|gesundheitswissenschaft|gesundheitsmanagement|nursing"),
    "psy": ("soc", r"psychologie|psychology"),
    "socio": ("soc", r"soziologie|politikwissenschaft|sozialwissenschaft|social sciences|political science"),
    "swork": ("soc", r"soziale arbeit|social work"),
    "bwl": ("biz", r"betriebswirtschaft|business administration|business management|wirtschaftswissenschaft"),
    "vwl": ("biz", r"volkswirtschaft|economics"),
    "law": ("biz", r"rechtswissenschaft|jura\b|\blaw\b|juristisch"),
    "phil": ("hum", r"philosophie|philosophy|geschichtswissenschaft|history\b"),
    "lang": ("hum", r"philologie|sprachwissenschaft|linguistik|anglistik|germanistik|romanistik|literature"),
    "cult": ("hum", r"kulturwissenschaft|geisteswissenschaft|humanities|cultural studies"),
    "music": ("art", r"musik|\bmusic\b"),
    "arch": ("art", r"architektur|architecture|stadtplanung"),
    "design": ("art", r"gestaltung|bildende kunst|fine arts|\bdesign studies|communication design|kommunikationsdesign|produktdesign|mediendesign|industrial design"),
    "film": ("art", r"\bfilm|medienwissenschaft|medienwissenschaften"),
    "edu": ("edu", r"lehramt|pädagogik|erziehungswissenschaft|bildungswissenschaft|teacher education"),
    "theo": ("theo", r"theologie|theology"),
    "agri": ("agri", r"agrarwissenschaft|agrar|agricultur"),
    "forest": ("agri", r"forstwissenschaft|forestry"),
    "food": ("agri", r"ernährungswissenschaft|lebensmittel|nutrition|food science"),
    "land": ("agri", r"landschaftsarchitektur|landscape"),
}
SUBJECT_RX = {k: (a, re.compile(v, re.I)) for k, (a, v) in SUBJECTS.items()}
NAV_RX = re.compile(r"studium|studieren|studiengäng|studienangebot|fakultät|fachbereich|fachgebiet|departments?|"
                    r"faculties|study|studies|degree|programmes?|programs?\b", re.I)

# Second kind of evidence: what the school's own site says about degree levels, teaching language and fees.
# Each id -> (regex over link text/heading, whether the link href is searched too). They record only that
# the site shows such a page or word, with the URL as proof; they never claim eligibility or availability.
SIGNALS = {
    "bachelor": (r"bachelor|grundständig|undergraduate|\bB\.\s?(?:Sc|A|Eng|Ed)\b", False),
    "master": (r"master(?!plan|class)|postgraduate|\bM\.\s?(?:Sc|A|Eng|Ed)\b", False),
    # teaching language: English-taught programme pages / German-language programme pages
    "lang_en": (r"english[- ]taught|englischsprachig|taught in english|in english\b|programmes? in english|international (?:master|bachelor|degree|programmes?|programs?)|english[- ]language (?:programmes?|programs?|degree)", False),
    # fee page: evidence URL only (amounts differ per state/programme, so none is parsed or guessed)
    "tuition": (r"studiengebühr|tuition fee|studiengebuehr|gebührenordnung", False),
}
SIGNAL_RX = {k: (re.compile(v, re.I), href) for k, (v, href) in SIGNALS.items()}
# Scholarships and Taiwan partners are NOT scanned: a link word cannot show "open to Taiwanese applicants" or a real
# sister school (a first scan matched news items and country lists), so those need a human-checked source.
# Pages worth one extra request each for the fee-page signal.
GRANT_NAV_RX = re.compile(r"stipendi|scholarship|finanz|förder|funding|international|incoming|austausch|exchange|"
                          r"partnerhochschul|partner universit|worldwide|weltweit|gebühr|tuition", re.I)


class Page(HTMLParser):
    """Collects (text, href) of anchors and the text of headings/title."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.links, self.heads, self.tagged = [], [], []  # tagged = (tag, text), for callers that need <title>/<h1> only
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
            self.tagged.append((tag, text))
            self._h = None


def fetch(url, tries=3):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "text/html"})
            with urllib.request.urlopen(req, timeout=20) as r:
                if "html" not in (r.headers.get("Content-Type") or ""):
                    return None
                # read in chunks with a wall-clock cap: a server trickling bytes defeats the per-read socket timeout
                # (a full run once hung >70 min on such a host)
                t0, chunks, n = time.time(), [], 0
                while n < MAX_BYTES and time.time() - t0 < 30:
                    c = r.read(16384)
                    if not c:
                        break
                    chunks.append(c)
                    n += len(c)
                raw = b"".join(chunks)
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


# Open-day / taster pages are dated and go 404 after the event (issue #162).
EVENT_PAGE = re.compile(r"studieninformationstag|schnupper|info[-_]?session|/sif-\d{4}", re.I)
BAD_TARGET = re.compile(r"^(mailto:|tel:|javascript:)|\.(pdf|docx?|xlsx?|zip|jpe?g|png)(\?|$)|"
                        r"/(news|presse|press|aktuelles|veranstaltung(en)?|termine?|events?|jobs?|stellen|login|search|suche|"
                        r"impressum|datenschutz|kontakt)(/|$)|"
                        r"//(ub|bib|library|bibliothek)\.|bibliothek|library|pruefung|prüfung|schlagwort|"
                        + EVENT_PAGE.pattern + "|"
                        r"studienberatung|alumni|forschung|research|bewerb|apply|application|zulassung|verwaltung|aemter|ämter|dienste", re.I)
CURRICULUM = re.compile(r"studiengang|studiengaeng|studienangebot|studium|studieren|programme|program|degree|"
                        r"curricul|lehre|bachelor|master", re.I)


def link_target(page_url, href, host):
    """Absolute URL of an anchor if it can serve as a department page, else None.
    Same registrable domain only (faculties often live on subdomains); never the bare site root."""
    if not href or BAD_TARGET.search(href):
        return None
    full = urllib.parse.urljoin(page_url, href).split("#")[0]
    u = urllib.parse.urlparse(full)
    if u.scheme not in ("http", "https") or ".".join(u.netloc.split(".")[-2:]) != ".".join(host.split(".")[-2:]):
        return None
    if u.path in ("", "/") and not u.query:
        return None
    return full


def link_score(text, target):
    """Higher = more specific. Deeper paths and programme/curriculum wording win; long link texts
    (usually news teasers) lose."""
    path = urllib.parse.urlparse(target).path
    depth = min(len([x for x in path.split("/") if x]), 4)
    return depth * 2 + (3 if CURRICULUM.search(text + " " + path) else 0) - (2 if len(text) > 60 else 0)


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
    # up to 4 more pages for fee-page evidence (fee words first)
    grant_cands = [(t, h) for t, h in p0.links if h and GRANT_NAV_RX.search(t + " " + h)]
    n_before = len(nav)
    for text, href in sorted(grant_cands, key=lambda c: not SIGNAL_RX["tuition"][0].search(c[0])):
        full = urllib.parse.urljoin(site, href).split("#")[0]
        if urllib.parse.urlparse(full).netloc != host or full in seen or not allowed(rp, full):
            continue
        seen.add(full)
        nav.append(full)
        if len(nav) == n_before + 4:
            break
    t_start = time.time()
    for u in nav:
        if time.time() - t_start > SCHOOL_BUDGET_S:
            break  # guard: one slow school must not stall the whole run; what was read so far is kept
        time.sleep(1)  # politeness: 1 request per second per school
        h = fetch(u)
        if h:
            pages.append((u, h))
    areas, signals, best, best_sub = {}, {}, {}, {}
    for url, h in pages:
        p = Page()
        p.feed(h)
        for text, href in p.links:
            for k, rx in AREA_RX.items():
                if rx.search(text):
                    target = link_target(url, href, host)
                    if target:
                        sc = link_score(text, target)
                        if sc > best.get(k, (-1, ""))[0]:
                            best[k] = (sc, target)
        for text, href in p.links:
            for k, (area, rx) in SUBJECT_RX.items():
                if rx.search(text):
                    target = link_target(url, href, host)
                    if target:
                        sc = link_score(text, target)
                        if sc > best_sub.get(k, (-1, ""))[0]:
                            best_sub[k] = (sc, target)
        for text in p.heads:
            for k, rx in AREA_RX.items():
                if k not in areas and rx.search(text):
                    areas[k] = url  # heading only: no anchor of its own, so the page itself is the evidence
        for text, href in p.links + [(t, "") for t in p.heads]:
            for k, (rx, with_href) in SIGNAL_RX.items():
                if rx.search(text) or (with_href and rx.search(href or "")):
                    signals.setdefault(k, url)
    # an anchor's own target (the department / programme page) beats the page it was merely seen on
    for k, (_, target) in best.items():
        areas[k] = target
    subjects = {k: t for k, (_, t) in best_sub.items()}
    for k, t in subjects.items():  # a subject proves its parent area even if the area keyword list missed the link
        areas.setdefault(SUBJECTS[k][0], t)
    return {"status": "ok", "areas": areas, "subjects": subjects, "signals": signals}


def watch(args):
    """Run the crawl as a child; if the cache shows no progress for STALL_S, kill and resume.
    A DNS/TLS block ignores socket timeouts and threads cannot be killed, so the process boundary is the only hard stop.
    A school still in flight at STALL_STRIKES stalls is recorded as 'timeout' and skipped (re-run it with --only)."""
    strikes = {}
    while True:
        child = subprocess.Popen([sys.executable, "-X", "utf8", str(Path(__file__)), *[a for a in args if a != "--watch"]], creationflags=_NO_WINDOW)
        last, since = (CACHE.stat().st_mtime if CACHE.exists() else 0), time.time()
        while child.poll() is None:
            time.sleep(5)
            m = CACHE.stat().st_mtime if CACHE.exists() else 0
            if m != last:
                last, since = m, time.time()
            elif time.time() - since > STALL_S:
                child.kill()
                child.wait()
                stuck = json.loads(INFLIGHT.read_text(encoding="utf-8")) if INFLIGHT.exists() else []
                print("STALL: killed; in flight:", stuck, file=sys.stderr, flush=True)
                cache = json.loads(CACHE.read_text(encoding="utf-8")) if CACHE.exists() else {}
                for sid in stuck:
                    strikes[sid] = strikes.get(sid, 0) + 1
                    if strikes[sid] >= STALL_STRIKES:
                        cache[sid] = {"status": "timeout", "areas": {}, "subjects": {}, "signals": {}, "checked": time.strftime("%Y-%m-%d")}
                tmp = CACHE.with_suffix(".tmp")
                tmp.write_text(json.dumps(dict(sorted(cache.items())), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
                tmp.replace(CACHE)
                break
        else:
            INFLIGHT.unlink(missing_ok=True)
            return child.returncode


def main():
    args = sys.argv[1:]
    if "--watch" in args:
        return watch(args)
    unis =json.loads(UNIS.read_text(encoding="utf-8"))
    if "--only" in args:
        want = set(args[args.index("--only") + 1].split(","))
        unis = [u for u in unis if u["id"] in want]
    if "--limit" in args:
        unis = unis[: int(args[args.index("--limit") + 1])]
    cache = json.loads(CACHE.read_text(encoding="utf-8")) if CACHE.exists() else {}
    def save():
        tmp = CACHE.with_suffix(".tmp")  # write-then-replace: a kill mid-write cannot leave a half file
        tmp.write_text(json.dumps(dict(sorted(cache.items())), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        tmp.replace(CACHE)

    # resume: entries already scanned with the current schema are kept (a restart after a kill continues, not repeats)
    if "--force" not in args:
        unis = [u for u in unis if "subjects" not in cache.get(u["id"], {})]
    faulthandler.dump_traceback_later(600, repeat=True, file=sys.stderr)  # shows where threads hang if a run stalls
    done = 0
    inflight = set()  # ids being scanned now; the watchdog reads this to learn which school stalled

    def tracked(u):
        inflight.add(u["id"])
        INFLIGHT.write_text(json.dumps(sorted(inflight)), encoding="utf-8")
        try:
            return scan(u)
        finally:
            inflight.discard(u["id"])
            INFLIGHT.write_text(json.dumps(sorted(inflight)), encoding="utf-8")

    with ThreadPoolExecutor(max_workers=8) as ex:
        futs = {ex.submit(tracked, u): u for u in unis}
        for fut in as_completed(futs):
            try:
                res = fut.result()
            except Exception as e:  # one school's crash must not lose the rest; keep the old entry if any
                print("FAILED", futs[fut]["id"], repr(e)[:120], file=sys.stderr, flush=True)
                continue
            res["checked"] = time.strftime("%Y-%m-%d")
            cache[futs[fut]["id"]] = res
            done += 1
            save()  # every school: the watchdog uses this file's mtime as its progress signal
            if done % SAVE_EVERY == 0:
                print(f"progress {done}/{len(unis)}", file=sys.stderr, flush=True)
    save()
    stat = {}
    for r in cache.values():
        stat[r["status"]] = stat.get(r["status"], 0) + 1
    print(stat, "with >=1 area:", sum(1 for r in cache.values() if r["areas"]))
    for k in ("bachelor", "master", "lang_en", "tuition"):
        print(k, sum(1 for r in cache.values() if k in r.get("signals", {})))


if __name__ == "__main__":
    sys.exit(main())
