"""Build data/usage.json: the decklists of the last 30 days, online (play.limitlesstcg.com) and Japanese City League
(limitlesstcg.com), in a compact form the Meta page reads to show the archetypes of each source and to search the lists
by card, with the share of lists that play a card in the last 7, 15 or 30 days.

usage: build_usage.py <online cache dir> <City League cache dir> <data dir>

{ "date": "YYYY-MM-DD",
  "cards": [[name, set, number], ...],           every card, once (the first print seen gives the picture)
  "archs": [name, ...],                           the archetypes
  "src": { "online": {"tours": [[name, date, players, url], ...], "lists": [[tour, place, player, arch, wins, losses, ties, c, n, c, n, ...], ...]},
           "jp":     {"tours": [[name, date, players, url], ...], "lists": [[tour, place, player, arch, c, n, c, n, ...], ...]} } }
"""
import json, os, sys, datetime, re

ONLINE, JP, DATA = sys.argv[1], sys.argv[2], sys.argv[3]
DAYS = int(os.environ.get("DAYS", "30"))
today = datetime.date.today()
cutoff = today - datetime.timedelta(days=DAYS)

cards, cidx = [], {}
def card(name, st, num):
    name = (name or "").strip()
    if not name:
        return None
    if name not in cidx:
        cidx[name] = len(cards); cards.append([name, st or "", str(num or "")])
    return cidx[name]
archs, aidx = [], {}
def arch(name):
    name = name or "Altro"
    if name not in aidx:
        aidx[name] = len(archs); archs.append(name)
    return aidx[name]
flat = lambda L: [x for c in L for x in c]

# online: every public list of the tournaments of the window; the names of the decks also name the Japanese icons
icon_name = {}
online = {"tours": [], "lists": []}
for fn in sorted(os.listdir(ONLINE)) if os.path.isdir(ONLINE) else []:
    if not fn.endswith(".json"):
        continue
    t = json.load(open(os.path.join(ONLINE, fn)))
    m = t.get("meta", {}); d = (m.get("date") or "")[:10]
    if not d or datetime.date.fromisoformat(d) < cutoff:
        continue
    ti = len(online["tours"])
    online["tours"].append([m.get("name", ""), d, m.get("players") or 0, f"https://play.limitlesstcg.com/tournament/{m.get('id')}/standings"])
    for s in t.get("standings") or []:
        dk = s.get("deck") or {}
        if dk.get("icons") and dk.get("name"):
            icon_name.setdefault(tuple(dk["icons"]), dk["name"])
        dl = s.get("decklist")
        if not dl:
            continue
        L = [(card(c.get("name"), c.get("set"), c.get("number")), c.get("count", 0)) for part in dl.values() for c in (part or [])]
        L = [(i, n) for i, n in L if i is not None and n]
        if not L:
            continue
        r = s.get("record") or {}
        online["lists"].append([ti, s.get("placing") or 0, s.get("player") or s.get("name") or "", arch(dk.get("name")),
                                r.get("wins", 0), r.get("losses", 0), r.get("ties", 0)] + flat(L))

# the known archetypes also name the icons (meta of Limitless, recommendations)
for f, key in (("meta.json", None), ("reco.json", "archetypes")):
    try:
        x = json.load(open(os.path.join(DATA, f)))
        for a in (x if key is None else x.get(key, [])):
            if a.get("icons") and a.get("name"):
                icon_name.setdefault(tuple(a["icons"]), a["name"])
    except Exception:
        pass
icon_sorted = {}
for k, v in icon_name.items(): icon_sorted.setdefault(tuple(sorted(k)), v)
def pretty(slug):
    # "kangaskhan-mega" -> "Mega Kangaskhan", "lucario-mega-z" -> "Mega Lucario Z"
    w = slug.split("-")
    mega = "mega" in w
    w = [x for x in w if x != "mega"]
    return ("Mega " if mega else "") + " ".join(x.title() for x in w)
def jp_arch(icons):
    if not icons:
        return "Altro"
    n = icon_name.get(tuple(icons)) or icon_sorted.get(tuple(sorted(icons)))
    if n:
        return n
    return " ".join(pretty(w) for w in icons)

# City League: the top of every tournament in the cache, with its decklist
jp = {"tours": [], "lists": []}
if os.path.isdir(JP):
    for fn in sorted(f for f in os.listdir(JP) if f.startswith("t")):
        t = json.load(open(os.path.join(JP, fn)))
        if datetime.date.fromisoformat(t["date"]) < cutoff:
            continue
        ti = None
        for x in t.get("top", []):
            lf = os.path.join(JP, f"l{x['list']}.json")
            if not os.path.exists(lf):
                continue
            L = [(card(c["name"], c["set"], c["number"]), c["count"]) for c in json.load(open(lf))["cards"]]
            L = [(i, n) for i, n in L if i is not None and n]
            if not L:
                continue
            if ti is None:
                ti = len(jp["tours"])
                jp["tours"].append([f"City League {t['city']}", t["date"], len(t.get("top", [])), t["url"]])
            jp["lists"].append([ti, x["place"], x["player"], arch(jp_arch(x.get("icons")))] + flat(L))

# the numbers the Meta page shows, made here so the page loads a small file (all the lists would be several MB):
#   tours: [name, date, players, url, winner archetype]
#   total: lists in the last 7, 15, 30 days
#   arch:  {archetype: [[lists, top 8, 1st, wins, losses, ties] for 7, 15, 30 days]}
#   card:  {card: [lists 7, 15, 30, copies 7, 15, 30, [list, copies, list, copies… the REFS newest], {archetype: [lists 7, 15, 30, copies 30]}]}
#   lists: [tour, place, player, archetype, wins, losses, ties] only the lists some card refers to
WIN = (7, 15, 30)
REFS = int(os.environ.get("REFS", "30"))
def summarize(S, online_src):
    tours, lists = S["tours"], S["lists"]
    age = [(today - datetime.date.fromisoformat(t[1])).days for t in tours]
    head = 7 if online_src else 4
    L = []
    for x in lists:
        cards_n = {}
        for j in range(head, len(x), 2): cards_n[x[j]] = cards_n.get(x[j], 0) + x[j + 1]
        L.append({"t": x[0], "place": x[1], "player": x[2], "arch": x[3], "rec": x[4:7] if online_src else [0, 0, 0], "cards": cards_n, "age": age[x[0]]})
    total = [sum(1 for l in L if l["age"] < w) for w in WIN]
    arch = {}
    for l in L:
        a = arch.setdefault(l["arch"], [[0, 0, 0, 0, 0, 0] for _ in WIN])
        for k, w in enumerate(WIN):
            if l["age"] < w:
                r = a[k]; r[0] += 1; r[1] += 1 if 0 < l["place"] <= 8 else 0; r[2] += 1 if l["place"] == 1 else 0
                r[3] += l["rec"][0]; r[4] += l["rec"][1]; r[5] += l["rec"][2]
    order = sorted(range(len(L)), key=lambda i: (L[i]["age"], L[i]["place"] or 999))
    card, refd = {}, set()
    for i in order:
        l = L[i]
        for ci, n in l["cards"].items():
            c = card.setdefault(ci, [0, 0, 0, 0, 0, 0, [], {}])
            for k, w in enumerate(WIN):
                if l["age"] < w: c[k] += 1; c[3 + k] += n
            if len(c[6]) < REFS: c[6].append([i, n]); refd.add(i)
            b = c[7].setdefault(l["arch"], [0, 0, 0, 0])
            for k, w in enumerate(WIN):
                if l["age"] < w: b[k] += 1
            b[3] += n
    # the lists that are referred to, renumbered
    keep = sorted(refd); pos = {i: k for k, i in enumerate(keep)}
    for c in card.values(): c[6] = [x for r in c[6] for x in (pos[r[0]], r[1])]
    winner = {}
    for l in L:
        if l["place"] == 1: winner.setdefault(l["t"], l["arch"])
    return {"tours": [t + [winner.get(k, -1)] for k, t in enumerate(tours)], "total": total, "arch": arch, "card": card,
            "lists": [[L[i]["t"], L[i]["place"], L[i]["player"], L[i]["arch"]] + L[i]["rec"] for i in keep]}

nl = (len(online["lists"]), len(jp["lists"]))
out = {"date": today.isoformat(), "days": DAYS, "cards": cards, "archs": archs, "src": {"online": summarize(online, True), "jp": summarize(jp, False)}}
if sum(nl) < 50:
    sys.exit("too few decklists: data/usage.json not written")
json.dump(out, open(os.path.join(DATA, "usage.json"), "w"), ensure_ascii=False, separators=(",", ":"))
print(f"usage: {len(online['tours'])} online tournaments / {nl[0]} lists, {len(jp['tours'])} City League / {nl[1]} lists, {len(cards)} cards, {len(archs)} archetypes")
