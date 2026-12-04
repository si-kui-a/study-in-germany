"""Keep only the department links whose page really is about that subject (no AI, stdlib only).

Usage:
    python C:/Projects/_scripts/crawl_watch.py --progress university_fields_cache.json -- python verify_university_links.py [--only id,id] [--limit N]

Why: build_university_fields.py picks a link by its anchor text, so a portal, course-list or news page that merely
carries the word can slip in (2 of 8 spot-checked links, 2026-12-04). Here every stored area/subject link is fetched
once and kept only if (a) the final URL (after redirects) is not a portal/course/login/news-type page and (b) the
page's own <title> or <h1> matches that subject's or area's keyword regex. Everything else is dropped from the cache
and listed under "rejected" with the reason, so the card falls back to the area chip or no link.
A school is marked "verified_on" only when every link was checked; a re-crawl (--force) rewrites the entry without
that mark, and tests/university-tags.test.ts then fails until this script has run again.
"""
import json
import re
import sys
import time
import urllib.parse
import urllib.request
import urllib.robotparser
from concurrent.futures import ThreadPoolExecutor, as_completed

import build_university_fields as B

SCHOOL_BUDGET_S = 180
# Pages that carry a subject word without being the department / programme page.
NOT_DEPT = re.compile(r"portal|moodle|ilias|\blsf\b|campusnet|vorlesungsverzeichnis|vvz|stundenplan|modulhandbuch|"
                      r"/kurs(e|/|$)|/kurse|veranstaltungs|personen|mitarbeit|staff|publikation|stellenangebot|"
                      r"/news|/presse|/aktuell|/events?\b|login|sso\.|shibboleth|campusleben|/projekte?(/|$)|/sport(/|$)|/go-out", re.I)


def fetch_final(url):
    """(final_url, html) or (None, None). Same size/time caps as the crawler."""
    for i in range(2):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": B.UA, "Accept": "text/html"})
            with urllib.request.urlopen(req, timeout=20) as r:
                if "html" not in (r.headers.get("Content-Type") or ""):
                    return None, None
                t0, chunks, n = time.time(), [], 0
                while n < B.MAX_BYTES and time.time() - t0 < 30:
                    c = r.read(16384)
                    if not c:
                        break
                    chunks.append(c)
                    n += len(c)
                return r.geturl(), b"".join(chunks).decode(r.headers.get_content_charset() or "utf-8", errors="replace")
        except Exception as e:
            if getattr(e, "code", 0) in (401, 403, 404, 410):
                return None, None
            time.sleep(2 ** (i + 1))
    return None, None


def judge(rx, url):
    """None if the link passes, else the reason it is dropped."""
    final, html = fetch_final(url)
    if html is None:
        return "unreachable"
    if B.BAD_TARGET.search(final) or NOT_DEPT.search(final):
        return "bad-target:" + final
    p = B.Page()
    p.feed(html)
    # <title> and <h1> only: h2-h4 and <option> hold menu entries that name every subject of the school
    if not any(rx.search(t) for tag, t in p.tagged if tag in ("title", "h1")):
        return "title-mismatch"
    return None


def verify_school(uni, entry):
    site = uni.get("website") or ""
    root = "{0.scheme}://{0.netloc}".format(urllib.parse.urlparse(site))
    rp = urllib.robotparser.RobotFileParser()
    try:
        rp.parse((B.fetch(root + "/robots.txt") or "").splitlines())
    except Exception:
        pass
    subs = entry.get("subjects", {})
    jobs = [("subjects", k, u, B.SUBJECT_RX[k][1]) for k, u in subs.items() if k in B.SUBJECT_RX]
    jobs += [("areas", k, u, B.AREA_RX[k]) for k, u in entry.get("areas", {}).items() if k in B.AREA_RX]
    keep = {"subjects": {}, "areas": {}}
    rejected, t0, memo = {}, time.time(), {}
    for kind, k, url, rx in jobs:
        if time.time() - t0 > SCHOOL_BUDGET_S:
            rejected[f"{kind}:{k}"] = {"url": url, "why": "unchecked"}  # out of time: never shown unverified
            continue
        if kind == "areas":
            # an area link that is really a subject's page is judged by that subject's keyword as well
            extra = [B.SUBJECT_RX[s][1].pattern for s, su in subs.items() if su == url and s in B.SUBJECT_RX]
            if extra:
                rx = re.compile("|".join([rx.pattern] + extra), re.I)
        if not B.allowed(rp, url):
            why = "robots"
        else:
            key = (url, rx.pattern)
            if key not in memo:
                time.sleep(1)  # 1 request per second per school
                memo[key] = judge(rx, url)
            why = memo[key]
        if why:
            rejected[f"{kind}:{k}"] = {"url": url, "why": why}
        else:
            keep[kind][k] = url
    return close_areas({**entry, "subjects": keep["subjects"], "areas": keep["areas"], "rejected": rejected,
                        "verified_on": time.strftime("%Y-%m-%d")})


def close_areas(entry):
    """A verified subject proves its parent area with its own (verified) link; no network needed."""
    for k, url in entry.get("subjects", {}).items():
        entry["areas"].setdefault(B.SUBJECTS[k][0], url)
    return entry


def main():
    args = sys.argv[1:]
    unis = {u["id"]: u for u in json.loads(B.UNIS.read_text(encoding="utf-8"))}
    cache = json.loads(B.CACHE.read_text(encoding="utf-8"))
    for e in cache.values():  # entries verified before close_areas existed
        if "verified_on" in e:
            close_areas(e)
    todo = [i for i, e in cache.items() if e.get("status") == "ok" and "verified_on" not in e and i in unis]
    if "--only" in args:
        todo = [i for i in todo if i in set(args[args.index("--only") + 1].split(","))]
    if "--limit" in args:
        todo = todo[: int(args[args.index("--limit") + 1])]
    print(f"to verify: {len(todo)}", file=sys.stderr, flush=True)
    done = dropped = incomplete = 0

    def save():
        tmp = B.CACHE.with_suffix(".tmp")  # write-then-replace; the watchdog reads this file's mtime as progress
        tmp.write_text(json.dumps(dict(sorted(cache.items())), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        tmp.replace(B.CACHE)

    with ThreadPoolExecutor(max_workers=8) as ex:
        futs = {ex.submit(verify_school, unis[i], cache[i]): i for i in todo}
        for fut in as_completed(futs):
            sid = futs[fut]
            try:
                res = fut.result()
            except Exception as e:
                print("FAILED", sid, repr(e)[:120], file=sys.stderr, flush=True)
                continue
            if res is None:
                incomplete += 1
                continue
            dropped += len(res["rejected"])
            cache[sid] = res
            done += 1
            save()
            if done % 25 == 0:
                print(f"verified {done}/{len(todo)}", file=sys.stderr, flush=True)
    save()
    print(f"verified {done}, links dropped {dropped}, incomplete {incomplete}")


if __name__ == "__main__":
    sys.exit(main())
