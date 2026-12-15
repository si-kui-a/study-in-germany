"""Build src/data/universities.json (all German Hochschulen).

Sources (both free, no auth):
  1. de.wikipedia 'Liste der Hochschulen in Deutschland' - name, Land, type, Traeger, Promotionsrecht,
     founding year, students (list is based on HRK Hochschulkompass / Destatis).
  2. Wikidata (matched through the dewiki article title) - official website, seat city, zh/en labels.
HRK Hochschulkompass itself sits behind a bot challenge, so it is not scraped.
Re-run to refresh: python scripts/data-build/build_universities.py
After editing only local files (fields cache, website_overrides.json): add --offline to re-apply them
to the existing universities.json without fetching Wikipedia/Wikidata again.
"""
import json
import re
import sys
import time
import urllib.parse
import unicodedata
import urllib.request
from pathlib import Path

from build_university_fields import EVENT_PAGE

# Wikidata often serves Simplified labels (zh falls through to zh-cn); this id -> Traditional map
# was made once with OpenCC s2t and is applied over the Wikidata label so a rebuild keeps it.
TRAD_ZH = json.loads((Path(__file__).with_name("universities_zh_trad.json")).read_text(encoding="utf-8"))
SELF_ZH = json.loads((Path(__file__).with_name("universities_zh.json")).read_text(encoding="utf-8"))
_FIELDS_CACHE = Path(__file__).with_name("university_fields_cache.json")
FIELDS = json.loads(_FIELDS_CACHE.read_text(encoding="utf-8")) if _FIELDS_CACHE.exists() else {}
_DIR = Path(__file__).parent
TW_PARTNERS = json.loads((_DIR / "taiwan_partners.json").read_text(encoding="utf-8"))
EXTRA = json.loads((_DIR / "extra_universities.json").read_text(encoding="utf-8"))
# Wikidata websites that are dead or moved, each re-checked by hand (id -> {website, checked}).
SITE_FIX = json.loads((_DIR / "website_overrides.json").read_text(encoding="utf-8"))["schools"]
# Department pages the content-health run found 404, confirmed by hand.
DEAD_LINKS = set(json.loads((_DIR / "website_overrides.json").read_text(encoding="utf-8"))["dead_links"])
UNI_ASSIST_URL ="https://www.uni-assist.de/tools/uni-assist-hochschulen/"
# uni-assist names that differ from the Wikipedia names (member name -> our id); checked by hand 2026-12-03.
UA_ALIAS = {
    "Hochschule Offenburg": "hochschule-fuer-technik-wirtschaft-und-medien-offenburg",
    "Hochschule Ansbach": "hochschule-fuer-angewandte-wissenschaften-ansbach",
    "Hochschule Coburg": "hochschule-fuer-angewandte-wissenschaften-coburg",
    "Hochschule Kempten": "hochschule-fuer-angewandte-wissenschaften-kempten",
    "Hochschule Landshut": "hochschule-fuer-angewandte-wissenschaften-landshut",
    "Hochschule Kiel": "hochschule-fuer-angewandte-wissenschaften-kiel",
    "Stiftung Universität Hildesheim": "universitaet-hildesheim",
    "Goethe-Universität Frankfurt am Main": "johann-wolfgang-goethe-universitaet-frankfurt-am-main",
    "Leibniz Universität Hannover": "gottfried-wilhelm-leibniz-universitaet-hannover",
    "Tierärztliche Hochschule Hannover": "stiftung-tieraerztliche-hochschule-hannover",
    "Ostfalia Hochschule für angewandte Wissenschaften": "hochschule-braunschweig-wolfenbuettel-ostfalia-hochschule-fu",
    "Internationale Hochschule SDI München": "sprachen-dolmetscher-institut-muenchen",
    "Westfälische Hochschule": "westfaelische-hochschule-gelsenkirchen-bocholt-recklinghause",
    "Katholische Stiftungsfachhochschule München": "katholische-stiftungshochschule-muenchen",
    "Hochschule Hof": "hochschule-fuer-angewandte-wissenschaften-hof",
    "Hochschule München": "hochschule-fuer-angewandte-wissenschaften-muenchen",
    "Hochschule Neu-Ulm": "hochschule-fuer-angewandte-wissenschaften-neu-ulm",
    "Hochschule Weihenstephan-Triesdorf": "hochschule-fuer-angewandte-wissenschaften-weihenstephan-trie",
    "Evangelische Hochschule Nürnberg": "evangelische-hochschule-nuernberg",
    "Medical School Hamburg": "msh-medical-school-hamburg",
    # HMU moved its seat from Potsdam to Erfurt; uni-assist lists both names, the school's website is the same one.
    "Health and Medical University Erfurt": "health-and-medical-university-potsdam",
    "Charité - Universitätsmedizin Berlin": "charite-universitaetsmedizin-berlin",
    "Medizinische Universität Lausitz - Carl Thiem": "medizinische-universitaet-lausitz-carl-thiem",
    "INU - Innovative University of Applied Sciences": "inu-innovative-university-of-applied-sciences",
}
UA = "sig-univ-data/0.1 (study-in-germany site data build)"


def _norm(s):
    s = unicodedata.normalize("NFKD", s.lower()).encode("ascii", "ignore").decode()
    return " ".join(re.sub(r"[^a-z0-9 ]", " ", re.sub(r"\(.*?\)", "", s)).split())


def uni_assist_ids(names):
    """ids of schools on the uni-assist member list: same name, or the member name as the start of ours."""
    members = [m.strip() for m in (_DIR / "uni_assist_members.txt").read_text(encoding="utf-8").splitlines()
               if m.strip() and not m.startswith("#")]
    hit, missing = set(), []
    for m in members:
        if m in UA_ALIAS:
            if UA_ALIAS[m] in names:
                hit.add(UA_ALIAS[m])
            else:
                missing.append(m)
            continue
        nm = _norm(m)
        found = [sid for sid, name in names.items() if _norm(name) == nm or _norm(name).startswith(nm + " ")]
        hit.update(found)
        if not found:
            missing.append(m)
    return hit, missing
OUT = Path(__file__).resolve().parents[2] / "src" / "data" / "universities.json"
LAND = {"BW": "Baden-Württemberg", "BY": "Bayern", "BE": "Berlin", "BB": "Brandenburg", "HB": "Bremen",
        "HH": "Hamburg", "HE": "Hessen", "MV": "Mecklenburg-Vorpommern", "NI": "Niedersachsen",
        "NW": "Nordrhein-Westfalen", "RP": "Rheinland-Pfalz", "SL": "Saarland", "SN": "Sachsen",
        "ST": "Sachsen-Anhalt", "SH": "Schleswig-Holstein", "TH": "Thüringen"}


def get(url, tries=6):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
            return json.load(urllib.request.urlopen(req, timeout=90))
        except Exception as e:  # backoff for rate limits / transient errors
            if i == tries - 1:
                raise
            # WDQS can throttle to 1 request/minute; honour that instead of hammering it.
            time.sleep(65 if getattr(e, "code", None) == 429 else 2 ** (i + 1))
    raise RuntimeError("unreachable")


def clean(s):
    s = re.sub(r"<ref[^>]*/>|<ref.*?</ref>", "", s, flags=re.S)
    s = re.sub(r"\{\{formatnum:(\d+)\}\}", r"\1", s)
    s = re.sub(r"style=\"[^\"]*\"\s*\|", "", s)
    return s.strip()


def parse_list():
    q = ("https://de.wikipedia.org/w/api.php?action=parse&page=Liste_der_Hochschulen_in_Deutschland"
         "&prop=wikitext&format=json&formatversion=2")
    text = get(q)["parse"]["wikitext"]
    rows = []
    for block in text.split("\n|-")[1:]:
        cells = [c for c in re.split(r"\|\||\n\|", block.strip().lstrip("|").strip()) if c.strip()]
        cells = [clean(c) for c in cells]
        if len(cells) < 7:
            continue
        m = re.match(r"\[\[([^\]|]+)(?:\|([^\]]+))?\]\]", cells[0])
        if not m:
            continue
        land = re.search(r"DE-([A-Z]{2})", cells[1])
        stu = re.sub(r"\D", "", cells[6])
        yr = re.search(r"\d{4}", cells[5])
        rows.append({
            "wiki": m.group(1), "name_de": (m.group(2) or m.group(1)).strip(),
            "land_key": land.group(1) if land else None, "type": cells[2], "carrier": cells[3],
            "doctorate": re.sub(r"[\[\]]", "", cells[4]).strip().lower().startswith("ja"),
            "founded_year": int(yr.group()) if yr else None,
            "students": int(stu) if stu else None,
            "hrk_member": cells[7].lower().startswith("ja") if len(cells) > 7 else None,
        })
    return rows


def enrich(rows):
    # Uses the ordinary MediaWiki / Wikidata APIs (50 ids per call) instead of the SPARQL endpoint,
    # which throttles to 1 request/minute during outages.
    titles = sorted({r["wiki"] for r in rows})
    qid = {}  # dewiki title -> QID
    for i in range(0, len(titles), 50):
        chunk = titles[i:i + 50]
        url = ("https://de.wikipedia.org/w/api.php?action=query&prop=pageprops&ppprop=wikibase_item"
               "&redirects=1&format=json&formatversion=2&titles=" + urllib.parse.quote("|".join(chunk)))
        res = get(url)["query"]
        alias = {}
        for key in ("normalized", "redirects"):
            for m in res.get(key, []):
                alias[m["from"]] = m["to"]
        by_title = {p["title"]: p.get("pageprops", {}).get("wikibase_item") for p in res["pages"]}
        for t in chunk:
            end = t
            for _ in range(3):
                end = alias.get(end, end)
            qid[t] = by_title.get(end)

    def entities(ids, props):
        out = {}
        ids = sorted({x for x in ids if x})
        for i in range(0, len(ids), 50):
            url = ("https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=" + props +
                   "&languages=zh-hant|zh-tw|zh|en|de&ids=" + "|".join(ids[i:i + 50]))
            out.update(get(url).get("entities", {}))
            time.sleep(0.5)
        return out

    def first_id(ent, prop):
        for c in ent.get("claims", {}).get(prop, []):
            v = c.get("mainsnak", {}).get("datavalue", {}).get("value")
            if isinstance(v, dict) and "id" in v:
                return v["id"]
        return None

    def label(ent, langs):
        for lg in langs:
            if lg in ent.get("labels", {}):
                return ent["labels"][lg]["value"]
        return None

    ents = entities(qid.values(), "claims|labels")
    city_ids = {first_id(e, "P159") or first_id(e, "P131") for e in ents.values()}
    city_labels = entities(city_ids, "labels")
    info = {}
    for t, q in qid.items():
        e = ents.get(q or "", {})
        site = None
        for c in e.get("claims", {}).get("P856", []):
            site = c.get("mainsnak", {}).get("datavalue", {}).get("value") or site
        cid = first_id(e, "P159") or first_id(e, "P131")
        info[t] = {
            "website": site,
            "city": label(city_labels.get(cid or "", {}), ("de", "en")),
            "name_zh": label(e, ("zh-hant", "zh-tw", "zh")),
            "name_en": label(e, ("en",)),
        }
    return info


def slug(s):
    s = s.lower().replace("ä", "ae").replace("ö", "oe").replace("ü", "ue").replace("ß", "ss")
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")[:60]


def main():
    if "--offline" in sys.argv[1:]:
        return write(json.loads(OUT.read_text(encoding="utf-8")))
    rows = parse_list()
    info = enrich(rows)
    out, seen = [], set()
    for r in rows:
        d = info.get(r["wiki"], {})
        city = d.get("city")
        if city and re.fullmatch(r"Q\d+", city):
            city = None
        sid = slug(r["wiki"])
        if sid in seen:
            continue
        seen.add(sid)
        # Wikidata has no zh label for ~half the schools; fall back to our own translation
        # (universities_zh.json, id -> name) and mark it so the page can say it is not official.
        zh_wd = TRAD_ZH.get(sid) or d.get("name_zh")
        zh = zh_wd or SELF_ZH.get(sid)
        out.append({
            "id": sid, "name_zh": zh, "name_zh_src": None if not zh else ("wikidata" if zh_wd else "self"),
            "name_de": r["name_de"], "name_en": d.get("name_en"),
            "city": city, "land": LAND.get(r["land_key"]), "land_key": r["land_key"],
            "type": r["type"], "carrier": r["carrier"], "doctorate": r["doctorate"],
            "founded_year": r["founded_year"], "students": r["students"], "hrk_member": r["hrk_member"],
            "website": d.get("website"), "updated_at": time.strftime("%Y-%m"),
        })
    for e in EXTRA["schools"]:
        if e["id"] in seen:
            continue
        seen.add(e["id"])
        out.append({
            "id": e["id"], "name_zh": SELF_ZH.get(e["id"]), "name_zh_src": "self" if SELF_ZH.get(e["id"]) else None, "name_de": e["name_de"],
            "name_en": e["name_en"], "city": e["city"], "land": LAND[e["land_key"]], "land_key": e["land_key"],
            "type": e["type"], "carrier": e["carrier"], "doctorate": e["doctorate"],
            "founded_year": e["founded_year"], "students": e["students"], "hrk_member": e["hrk_member"],
            "website": e["website"], "updated_at": time.strftime("%Y-%m"),
        })
    ua_ids, ua_missing = uni_assist_ids({x["id"]: x["name_de"] for x in out})
    # Every uni-assist member must be a school on the site; add an alias or an extra_universities.json row.
    if ua_missing:
        sys.exit("uni-assist members without a school on the site: " + "; ".join(ua_missing))
    for x in out:
        x["uni_assist"] = x["id"] in ua_ids
        x["taiwan_partner"] = TW_PARTNERS.get(x["id"])
    write(out)


def apply_local(x):
    """Overlay the hand-kept local data on one school row; both build paths go through here."""
    fix = SITE_FIX.get(x["id"])
    if fix:
        x["website"] = fix["website"]
    # Subject areas come from each school's own site (build_university_fields.py cache);
    # no cache entry or an unreadable site stays empty and the page shows "待補".
    f = FIELDS.get(x["id"], {})
    live = lambda url: url not in DEAD_LINKS and not EVENT_PAGE.search(url)
    areas = f.get("areas", {})
    # The school still teaches the area when its page expired, so fall back to the school's homepage.
    x.update({"fields": sorted(areas), "fields_src": {k: u if live(u) else x["website"] for k, u in areas.items()},
              "subjects": {k: u for k, u in f.get("subjects", {}).items() if live(u)},
              "fields_status": f.get("status", "unchecked"), "signals": f.get("signals", {})})


def write(out):
    for x in out:
        apply_local(x)
    out.sort(key=lambda x: (x["land"] or "", x["name_de"]))
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    miss = {k: sum(1 for x in out if not x[k]) for k in ("city", "website", "name_zh", "land", "students")}
    print(len(out), "universities; missing:", miss)


if __name__ == "__main__":
    sys.exit(main())
