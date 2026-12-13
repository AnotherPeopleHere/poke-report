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
def jp_arch(icons):
    if not icons:
        return "Altro"
    n = icon_name.get(tuple(icons))
    if n:
        return n
    return " ".join(w.replace("-", " ").title() for w in icons)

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

out = {"date": today.isoformat(), "days": DAYS, "cards": cards, "archs": archs, "src": {"online": online, "jp": jp}}
if len(online["lists"]) + len(jp["lists"]) < 50:
    sys.exit("too few decklists: data/usage.json not written")
json.dump(out, open(os.path.join(DATA, "usage.json"), "w"), ensure_ascii=False, separators=(",", ":"))
print(f"usage: {len(online['tours'])} online tournaments / {len(online['lists'])} lists, {len(jp['tours'])} City League / {len(jp['lists'])} lists, {len(cards)} cards, {len(archs)} archetypes")
