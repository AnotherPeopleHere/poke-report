"""Build data/tours/: one small file for each tournament the Meta page can open (standings and decklists), for the sources
the browser cannot ask itself (limitlesstcg.com has no open API; the online tournaments are asked to play.limitlesstcg.com
by the page when they are opened).

usage: build_tours.py <data dir> <City League cache dir> <Regional cache dir>
  data/tours/jp-<id>.json   a City League of the last DAYS days: its top (8 or 16) with the decklists
  data/tours/reg-<id>.json  a Regional of data/tourneys.json: the whole standings, the decklists of the first REG_LISTS
Each file: {"name", "date", "url", "players": n, "rows": [[place, player, country, deck, [icons], list or null]]}
with list = ["count|name|set|number|type", ...]. Files of tournaments no longer in the window are removed.
"""
import html, json, os, re, sys, time, datetime, urllib.request

DATA, JP, REG = sys.argv[1], sys.argv[2], sys.argv[3]
DAYS = int(os.environ.get("DAYS", "30"))
REG_LISTS = int(os.environ.get("REG_LISTS", "32"))
MAX_NEW = int(os.environ.get("MAX_NEW", "300"))
OUT = os.path.join(DATA, "tours")
os.makedirs(OUT, exist_ok=True); os.makedirs(REG, exist_ok=True)
BASE = "https://limitlesstcg.com"
fetched = 0

def get(path):
    global fetched
    fetched += 1
    for attempt in range(4):
        try:
            req = urllib.request.Request(BASE + path, headers={"User-Agent": "Mozilla/5.0 (poke-report stats)"})
            with urllib.request.urlopen(req, timeout=30) as r:
                out = r.read().decode("utf-8")
            time.sleep(0.7)
            return out
        except Exception:
            if attempt == 3:
                raise
            time.sleep(3 * (attempt + 1))

def save(name, obj):
    path = os.path.join(OUT, name)
    txt = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    if not os.path.exists(path) or open(path).read() != txt:     # unchanged files stay as they are (no noise in git)
        open(path, "w").write(txt)

CARD = re.compile(r'class="decklist-card"([^>]*)>.*?<span class="card-count">(\d+)</span>', re.S)
attr = lambda a, k: html.unescape((re.search(rf'data-{k}="([^"]*)"', a) or [None, ""])[1])
def parse_list(page):
    return [f"{n}|{attr(a, 'name')}|{attr(a, 'set')}|{attr(a, 'number')}|{attr(a, 'type')}" for a, n in CARD.findall(page)]
def pretty(slug):
    w = slug.split("-"); mega = "mega" in w; w = [x for x in w if x != "mega"]
    return ("Mega " if mega else "") + " ".join(x.title() for x in w)

keep = set()
cutoff = datetime.date.today() - datetime.timedelta(days=DAYS)

# City League: from the cache of fetch_cityleague.py
for fn in sorted(os.listdir(JP)) if os.path.isdir(JP) else []:
    if not fn.startswith("t"):
        continue
    t = json.load(open(os.path.join(JP, fn)))
    if datetime.date.fromisoformat(t["date"]) < cutoff:
        continue
    rows = []
    for x in t.get("top", []):
        lf = os.path.join(JP, f"l{x['list']}.json")
        L = [f"{c['count']}|{c['name']}|{c['set']}|{c['number']}|{c['type']}" for c in json.load(open(lf))["cards"]] if os.path.exists(lf) else None
        rows.append([x["place"], x["player"], "JP", " ".join(pretty(i) for i in x.get("icons", [])), x.get("icons", []), L])
    name = f"jp-{t['id']}.json"; keep.add(name)
    save(name, {"name": f"City League {t['city']}", "shop": t.get("shop", ""), "date": t["date"], "url": t["url"], "players": len(rows), "rows": rows})

# Regional: the tournaments of data/tourneys.json, standings and the first REG_LISTS decklists (cached in REG)
ROW = re.compile(r'<tr data-rank="(\d+)" data-name="([^"]*)" data-country="([^"]*)" data-deck="([^"]*)"(.*?)</tr>', re.S)
for t in json.load(open(os.path.join(DATA, "tourneys.json"))):
    tid = t["url"].rstrip("/").split("/")[-1]
    sf = os.path.join(REG, f"s{tid}.json")
    if os.path.exists(sf):
        rows = json.load(open(sf))
    elif fetched < MAX_NEW:
        rows = [[int(r), html.unescape(n), c, html.unescape(d), re.findall(r'class="pokemon"[^>]*alt="([^"]+)"', rest),
                 (re.search(r'/decks/list/(\d+)', rest) or [None, None])[1]] for r, n, c, d, rest in ROW.findall(get(f"/tournaments/{tid}"))]
        if rows: json.dump(rows, open(sf, "w"), ensure_ascii=False)
    else:
        continue
    out = []
    for r, n, c, d, icons, lid in rows:
        L = None
        if lid and r <= REG_LISTS:
            lf = os.path.join(REG, f"l{lid}.json")
            if os.path.exists(lf):
                L = json.load(open(lf))
            elif fetched < MAX_NEW:
                L = parse_list(get(f"/decks/list/{lid}")) or None
                if L: json.dump(L, open(lf, "w"), ensure_ascii=False)
        out.append([r, n, c, d, icons, L])
    name = f"reg-{tid}.json"; keep.add(name)
    save(name, {"name": t["name"], "date": t["date"], "url": t["url"], "players": t.get("players") or len(out), "rows": out})

for fn in os.listdir(OUT):
    if fn.endswith(".json") and fn not in keep:
        os.remove(os.path.join(OUT, fn))
print(f"tours: {sum(1 for k in keep if k.startswith('jp-'))} City League, {sum(1 for k in keep if k.startswith('reg-'))} Regional, {fetched} pages fetched")
