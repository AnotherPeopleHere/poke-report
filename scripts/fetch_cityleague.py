"""Fetch the Japanese City League tournaments of the last DAYS days from limitlesstcg.com, with their top 8 and decklists.

usage: fetch_cityleague.py <cache dir>
Writes <cache>/t<id>.json for each tournament ({id, date, city, shop, url, top: [{place, player, list, icons}]}) and
<cache>/l<list id>.json for each decklist ({cards: [{count, set, number, name, lang, type}]}). What is in the cache is
never downloaded again, and one run downloads at most MAX_NEW pages: the first fill of the cache takes a few runs,
after that a run only fetches the new tournaments of the day. Old files (past the window) are removed.
"""
import html, json, os, re, sys, time, datetime, urllib.request

BASE = "https://limitlesstcg.com"
DAYS = int(os.environ.get("DAYS", "30"))
MAX_NEW = int(os.environ.get("MAX_NEW", "700"))
PAUSE = float(os.environ.get("PAUSE", "0.7"))
OUT = sys.argv[1] if len(sys.argv) > 1 else "cache-jp"
os.makedirs(OUT, exist_ok=True)
fetched = 0

def get(path):
    global fetched
    fetched += 1
    for attempt in range(4):
        try:
            req = urllib.request.Request(BASE + path, headers={"User-Agent": "Mozilla/5.0 (poke-report stats)"})
            with urllib.request.urlopen(req, timeout=30) as r:
                out = r.read().decode("utf-8")
            time.sleep(PAUSE)
            return out
        except Exception:
            if attempt == 3:
                raise
            time.sleep(3 * (attempt + 1))

today = datetime.date.today()
cutoff = today - datetime.timedelta(days=DAYS)

# the list of the tournaments, newest first, 100 a page, until the window is over
events, page = [], 1
while page <= 12:
    rows = re.findall(r'<tr data-date="([^"]+)" data-city="([^"]*)" data-shop="([^"]*)"[^>]*>.*?href="https://limitlesstcg\.com/tournaments/jp/(\d+)"',
                      get(f"/tournaments/jp?show=100&page={page}"), flags=re.S)
    if not rows:
        break
    old = False
    for d, city, shop, tid in rows:
        if datetime.date.fromisoformat(d) < cutoff:
            old = True
            continue
        events.append({"id": int(tid), "date": d, "city": html.unescape(city), "shop": html.unescape(shop), "url": f"{BASE}/tournaments/jp/{tid}"})
    if old:
        break
    page += 1
if not events:
    sys.exit("City League page format changed or empty: nothing written")

# each tournament, newest first: its top (place, player, list, the icons of the deck), then its decklists, so a run that
# stops at MAX_NEW leaves whole tournaments behind it
ROW = re.compile(r'<tr>\s*<td>(\d+)</td>\s*<td><a href="/players/jp/[^"]*">(.*?)</a></td>\s*<td>\s*<a href="https://limitlesstcg\.com/decks/list/jp/(\d+)">(.*?)</a>', re.S)
CARD = re.compile(r'class="decklist-card"([^>]*)>.*?<span class="card-count">(\d+)</span>', re.S)
attr = lambda a, k: (re.search(rf'data-{k}="([^"]*)"', a) or [None, ""])[1]
new_t = new_l = 0
for e in events:
    if fetched >= MAX_NEW:
        break
    fn = os.path.join(OUT, f"t{e['id']}.json")
    if os.path.exists(fn):
        e = json.load(open(fn))
    else:
        page = get(f"/tournaments/jp/{e['id']}")
        e["top"] = [{"place": int(p), "player": html.unescape(re.sub(r"<[^>]+>", "", pl)).strip(), "list": int(lid),
                     "icons": re.findall(r'alt="([^"]+)"', imgs)} for p, pl, lid, imgs in ROW.findall(page)]
        json.dump(e, open(fn, "w"), ensure_ascii=False)
        new_t += 1
    for x in e.get("top", []):
        lf = os.path.join(OUT, f"l{x['list']}.json")
        if os.path.exists(lf) or fetched >= MAX_NEW:
            continue
        cards = [{"count": int(n), "set": attr(a, "set"), "number": attr(a, "number"), "name": html.unescape(attr(a, "name")),
                  "lang": attr(a, "lang"), "type": attr(a, "type")} for a, n in CARD.findall(get(f"/decks/list/jp/{x['list']}"))]
        if cards:
            json.dump({"cards": cards}, open(lf, "w"), ensure_ascii=False)
            new_l += 1

# the tournaments past the window go away, with their lists
keep = {e["id"] for e in events}
for fn in os.listdir(OUT):
    if fn.startswith("t") and int(fn[1:-5]) not in keep:
        t = json.load(open(os.path.join(OUT, fn)))
        for x in t.get("top", []):
            lf = os.path.join(OUT, f"l{x['list']}.json")
            if os.path.exists(lf): os.remove(lf)
        os.remove(os.path.join(OUT, fn))

have_t = sum(1 for f in os.listdir(OUT) if f.startswith("t"))
have_l = sum(1 for f in os.listdir(OUT) if f.startswith("l"))
print(f"City League: {len(events)} tournaments in {DAYS} days, {have_t} in cache ({new_t} new), {have_l} lists ({new_l} new), {fetched} pages")
