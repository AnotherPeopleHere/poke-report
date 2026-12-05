"""Turn cached Limitless online tournaments into deck recommendations.

usage: analyze.py <cache dir> <card pool json> <out json>
"""
import json, os, sys, glob, datetime, collections, math, re

CACHE, POOL, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
EXCLUDED_WORD = "dragapult"                  # the group's "too popular" deck (all variants): hidden unless the user opts in
MIN_GAMES = 60                               # below this a win rate is too noisy to recommend
PRIOR = 30                                   # shrink win rates toward 50% by this many virtual games
now = datetime.datetime.now(datetime.timezone.utc)

pool = json.load(open(POOL))
card_by_print = {}
for c in pool:
    for p in c["p"]:
        card_by_print[(p[0].upper(), str(p[1]).upper())] = c
card_by_name = {}
for c in pool:
    card_by_name.setdefault(c["n"].lower(), c)

T = []
WINDOW_DAYS = int(os.environ.get("DAYS", "21"))
for fn in glob.glob(os.path.join(CACHE, "*.json")):
    try:
        t = json.load(open(fn))
    except Exception:
        continue
    d = datetime.datetime.fromisoformat(t["meta"]["date"].replace("Z", "+00:00"))
    if (now - d).days > WINDOW_DAYS:
        os.remove(fn)                     # outside the window: drop it from the cache too
        continue
    T.append(t)

deck_name, deck_icons = {}, {}
players_by_deck = collections.Counter()
recent_players = collections.Counter()
prev_players = collections.Counter()                      # players 8-14 days ago, for the usage trend
rec = collections.defaultdict(lambda: [0, 0, 0])            # deck -> W L T (non-mirror matches)
rec7 = collections.defaultdict(lambda: [0, 0, 0])
recOld = collections.defaultdict(lambda: [0, 0, 0])
mu = collections.defaultdict(lambda: [0, 0, 0])             # (a, b) -> W L T for a
lists = collections.defaultdict(list)
total_players = 0; total_matches = 0
dates = []

for t in T:
    meta = t["meta"]
    d = datetime.datetime.fromisoformat(meta["date"].replace("Z", "+00:00"))
    dates.append(d)
    age = (now - d).days
    pdeck = {}
    for s in t["standings"] or []:
        dk = s.get("deck") or {}
        did = dk.get("id")
        if not did or did == "other":
            continue
        pdeck[s["player"]] = did
        deck_name[did] = dk.get("name") or did
        deck_icons[did] = dk.get("icons") or []
        players_by_deck[did] += 1
        total_players += 1
        if age <= 7:
            recent_players[did] += 1
        elif age <= 14:
            prev_players[did] += 1
        r = s.get("record") or {}
        if s.get("decklist"):
            lists[did].append({"player": s.get("name") or s["player"], "tournament": meta["name"], "players": meta.get("players", 0),
                               "date": meta["date"][:10], "placing": s.get("placing"), "w": r.get("wins", 0), "l": r.get("losses", 0), "t": r.get("ties", 0),
                               "list": s["decklist"], "age": age})
    for m in t["pairings"] or []:
        a, b = m.get("player1"), m.get("player2")
        if not a or not b or a not in pdeck or b not in pdeck:
            continue
        da, db = pdeck[a], pdeck[b]
        w = m.get("winner")
        if w == a: ra, rb = 0, 1
        elif w == b: ra, rb = 1, 0
        elif w in (0, "0", None, "tie"): ra, rb = 2, 2
        else: continue                                   # double loss / unknown
        total_matches += 1
        mu[(da, db)][ra] += 1
        mu[(db, da)][rb] += 1
        if da == db:
            continue
        for dd, rr in ((da, ra), (db, rb)):
            rec[dd][rr] += 1
            (rec7 if age <= 7 else recOld)[dd][rr] += 1

def wr(r):
    g = sum(r); return (r[0] + 0.5 * r[2]) / g if g else None
def shrunk(r):
    g = sum(r); return (r[0] + 0.5 * r[2] + PRIOR * 0.5) / (g + PRIOR)

# ---------- playstyle from the most successful real lists ----------
SPREAD = re.compile(r"(damage counters on (each of )?your opponent's|each of your opponent's (benched )?pok[eé]mon|to 1 of your opponent's benched)", re.I)
LOCK = re.compile(r"(can't play any item|can't use abilities|prevent all (damage|effects)|can't attack|can't retreat)", re.I)
HEAL = re.compile(r"heal", re.I)
MILL = re.compile(r"discard the top .* of your opponent's deck", re.I)

def resolve(line):
    c = card_by_print.get((str(line.get("set", "")).upper(), str(line.get("number", "")).upper()))
    return c or card_by_name.get(str(line.get("name", "")).lower())

def profile(L, icons):
    pk = L.get("pokemon", []); tr = L.get("trainer", []); en = L.get("energy", [])
    n_poke = sum(x["count"] for x in pk); n_tr = sum(x["count"] for x in tr); n_en = sum(x["count"] for x in en)
    cards = [(resolve(x), x) for x in pk]
    keys = set()
    for ic in icons:
        parts = [p for p in ic.lower().split('-') if p not in ('mega', 'ex', 'alolan', 'galarian', 'hisuian', 'paldean')]
        if parts: keys.add(parts[0])
    core = {c['n'] for c, _ in cards if c and any(k in c['n'].lower().replace(' ', '').replace("'", '') for k in keys)}
    changed = True
    while changed:
        changed = False
        for c, _ in cards:
            if c and c['n'] not in core and any((cc and cc['n'] in core and cc['ef'] == c['n']) for cc, _ in cards):
                core.add(c['n']); changed = True
    core_cards = [(c, x) for c, x in cards if c and (c['n'] in core or not core)]
    stage2 = sum(x["count"] for c, x in cards if c and "Stage 2" in c["st"])
    basics = sum(x["count"] for c, x in cards if c and "Basic" in c["st"])
    exes = sum(x["count"] for c, x in cards if c and "ex" in c["st"])
    uniq_poke = len(pk)
    text = " ".join(" ".join([a[3] for a in c["at"]] + [a[1] for a in c["ab"]]) for c, _ in core_cards)
    trtext = " ".join(" ".join(c["ru"]) for c in (resolve(x) for x in tr) if c)
    styles = []
    if SPREAD.search(text): styles.append("spread")
    if LOCK.search(text) or (HEAL.search(text) and stage2 == 0): styles.append("controllo")
    if MILL.search(text): styles.append("mill")
    if stage2 >= 3 or any(x["name"] == "Rare Candy" for x in tr): styles.append("evoluzione")
    if n_poke and basics / max(1, n_poke) >= .8 and stage2 == 0: styles.append("aggro")
    singles = sum(1 for x in pk if x["count"] == 1)
    if uniq_poke >= 11 and singles >= 7: styles.append("toolbox")
    if not styles: styles.append("midrange")
    single_prize = exes == 0
    # difficulty: many distinct trainers + abilities + toolbox breadth make lines harder to pilot
    n_ab = sum(1 for c, _ in cards if c and c["ab"])
    diff_score = len(tr) * 0.6 + n_ab * 0.8 + uniq_poke * 0.4 + (2 if "controllo" in styles else 0)
    difficulty = 1 if diff_score < 13 else 2 if diff_score < 17 else 3
    return {"styles": styles, "singlePrize": single_prize, "difficulty": difficulty,
            "counts": {"pokemon": n_poke, "trainer": n_tr, "energy": n_en}}

def to_lines(L):
    out = []
    for sec in ("pokemon", "trainer", "energy"):
        for x in L.get(sec, []):
            out.append({"q": x["count"], "name": x["name"], "set": x.get("set", ""), "num": str(x.get("number", "")), "sec": sec})
    return out

# ---------- card trends inside each deck: share of lists playing a card, this week against the week before ----------
MIN_LISTS = 15                                # fewer lists than this in either week: no trend (too noisy)
def card_id(x):
    c = resolve(x)
    if c: return (c["n"], c["p"][0][0], str(c["p"][0][1]))
    return (x.get("name", ""), str(x.get("set", "")), str(x.get("number", "")))
def card_trends(d):
    now_l = [l["list"] for l in lists[d] if l["age"] <= 7]
    old_l = [l["list"] for l in lists[d] if 7 < l["age"] <= 14]
    if len(now_l) < MIN_LISTS or len(old_l) < MIN_LISTS:
        return None
    def inclusion(ls):
        cnt, copies = collections.Counter(), collections.Counter()
        for L in ls:
            seen = {}
            for sec in ("pokemon", "trainer", "energy"):
                for x in L.get(sec, []):
                    k = card_id(x); seen[k] = seen.get(k, 0) + x["count"]
            for k, q in seen.items():
                cnt[k] += 1; copies[k] += q
        return {k: (cnt[k] / len(ls), copies[k] / cnt[k]) for k in cnt}
    a, b = inclusion(now_l), inclusion(old_l)
    rows = []
    for k in set(a) | set(b):
        na, nb = a.get(k, (0, 0))[0], b.get(k, (0, 0))[0]
        if abs(na - nb) >= 0.04:
            rows.append({"name": k[0], "set": k[1], "num": k[2], "now": round(na, 3), "prev": round(nb, 3),
                         "delta": round(na - nb, 3), "avg": round(a.get(k, b.get(k))[1], 1)})
    up = sorted([r for r in rows if r["delta"] > 0], key=lambda r: -r["delta"])[:5]
    down = sorted([r for r in rows if r["delta"] < 0], key=lambda r: r["delta"])[:5]
    return {"lists": len(now_l), "listsPrev": len(old_l), "up": up, "down": down}

deck_ids = [d for d in players_by_deck if sum(rec[d]) >= 15]
top_by_play = sorted(deck_ids, key=lambda d: -players_by_deck[d])[:8]
avg = 0.5
res = []
for d in deck_ids:
    r = rec[d]; g = sum(r)
    best = sorted(lists[d], key=lambda x: (-(x["w"] - x["l"]), -x["players"], x["placing"] or 999))[:1]
    prof = profile(best[0]["list"], deck_icons.get(d, [])) if best else {"styles": ["midrange"], "singlePrize": False, "difficulty": 2, "counts": {}}
    vs = []
    for o in top_by_play:
        if o == d: continue
        m = mu[(d, o)]
        if sum(m) >= 6:
            vs.append({"id": o, "name": deck_name[o], "games": sum(m), "wr": round(wr(m), 3)})
    w7, wo = wr(rec7[d]), wr(recOld[d])
    trend = round(w7 - wo, 3) if (w7 is not None and wo is not None and sum(rec7[d]) >= 40 and sum(recOld[d]) >= 40) else None
    share = players_by_deck[d] / total_players if total_players else 0
    share7 = recent_players[d] / max(1, sum(recent_players.values()))
    s = shrunk(r)
    trend_w = min(1, sum(rec7[d]) / 300)          # trust a trend only as far as last week's sample allows
    score = s + max(-0.05, min(0.05, trend or 0)) * 0.3 * trend_w
    res.append({
        "id": d, "name": deck_name[d], "icons": deck_icons.get(d, []),
        "players": players_by_deck[d], "share": round(share, 4), "share7": round(share7, 4),
        "sharePrev": round(prev_players[d] / max(1, sum(prev_players.values())), 4) if sum(prev_players.values()) else None,
        "cards": card_trends(d),
        "W": r[0], "L": r[1], "T": r[2], "games": g, "wr": round(wr(r), 4) if g else None, "wrAdj": round(s, 4),
        "trend": trend, "score": round(score, 4), "vs": sorted(vs, key=lambda x: -x["games"]),
        "excluded": EXCLUDED_WORD in d,
        "exotic": share < 0.015 and g >= MIN_GAMES and s >= avg + 0.015,
        "recommendable": g >= MIN_GAMES,
        "style": prof,
        "list": ({"player": best[0]["player"], "tournament": best[0]["tournament"], "date": best[0]["date"],
                  "record": f'{best[0]["w"]}-{best[0]["l"]}-{best[0]["t"]}', "lines": to_lines(best[0]["list"])} if best else None),
        "url": f"https://play.limitlesstcg.com/decks/{d}?format=standard",
    })
res.sort(key=lambda x: -x["score"])
out = {
    "generated": now.strftime("%Y-%m-%d"),
    "window": {"from": min(dates).strftime("%Y-%m-%d") if dates else None, "to": max(dates).strftime("%Y-%m-%d") if dates else None,
               "tournaments": len(T), "players": total_players, "matches": total_matches},
    "top": [{"id": d, "name": deck_name[d]} for d in top_by_play],
    "archetypes": res,
}
json.dump(out, open(OUT, "w"), ensure_ascii=False)
print(json.dumps(out["window"]), len(res), "archetypes")
for x in res[:10]:
    print(f'{x["name"][:28]:28} share {x["share"]*100:5.1f}% games {x["games"]:5} wr {x["wr"]*100:5.1f} adj {x["wrAdj"]*100:5.1f} trend {x["trend"]} exotic {x["exotic"]} {x["style"]["styles"]} d{x["style"]["difficulty"]}')

# ---------- anti-meta lab (deck builder): the full matchup table of the decks people play ----------
# lab.json, next to the recommendations: every archetype with at least LAB_MIN players, its share of the field,
# and win-loss-tie of every pairing between them (mirror included), so the site can tell your weak spots against the meta.
LAB_MIN = 25
lab_decks = [d for d, n in players_by_deck.most_common() if n >= LAB_MIN]
lab_idx = {d: i for i, d in enumerate(lab_decks)}
lab = {
    "generated": out["generated"], "window": out["window"],
    "decks": [{"id": d, "name": deck_name[d], "icons": deck_icons.get(d, []), "players": players_by_deck[d],
               "share": round(players_by_deck[d] / max(1, total_players), 4)} for d in lab_decks],
    # "i,j": [wins, losses, ties] of deck i against deck j
    "mu": {f"{lab_idx[a]},{lab_idx[b]}": r for (a, b), r in mu.items() if a in lab_idx and b in lab_idx and sum(r)},
}
json.dump(lab, open(os.path.join(os.path.dirname(OUT) or ".", "lab.json"), "w"), ensure_ascii=False, separators=(",", ":"))
print("lab:", len(lab_decks), "decks,", len(lab["mu"]), "pairings")

# ---------- anti-meta lab, phase 2 (Tech): does playing a card change how an archetype does against each opponent? ----------
# For each archetype with enough lists and each card that only part of its lists play, the win-loss-tie of the matches
# played WITH that card, per opponent (and against the whole field). The site compares it with the archetype's total
# (base) to tell the cards that help against your weak spots. Written to tech.json, loaded only when the Tech tab opens.
TECH_MIN_LISTS, TECH_OPP, TECH_MIN_WITH = 40, 18, 8
tech_opps = lab_decks[:TECH_OPP]
opp_idx = {d: i for i, d in enumerate(lab_decks)}
def card_name(x):
    c = resolve(x); return c["n"] if c else x.get("name", "")
def list_cards(L):
    out = {}
    for sec in ("pokemon", "trainer", "energy"):
        for x in L.get(sec, []):
            n = card_name(x); out[n] = out.get(n, 0) + x["count"]
    return out
tech_arch = [d for d in lab_decks if len(lists[d]) >= TECH_MIN_LISTS]
inc = {}
for d in tech_arch:
    cnt, cop = collections.Counter(), collections.Counter()
    for l in lists[d]:
        for n, q in list_cards(l["list"]).items(): cnt[n] += 1; cop[n] += q
    N = len(lists[d])
    inc[d] = {n: (cnt[n] / N, cop[n] / cnt[n]) for n in cnt if 0.03 <= cnt[n] / N <= 0.97 and cnt[n] >= TECH_MIN_WITH}
base = collections.defaultdict(lambda: [0, 0, 0])                       # (deck, opp or "all") -> W L T, lists known
withc = collections.defaultdict(lambda: [0, 0, 0])                      # (deck, card, opp or "all") -> W L T
for t in T:
    pdeck, plist = {}, {}
    for s in t["standings"] or []:
        dk = (s.get("deck") or {}).get("id")
        if dk and dk != "other": pdeck[s["player"]] = dk
        if dk in inc and s.get("decklist"): plist[s["player"]] = list_cards(s["decklist"])
    for m in t["pairings"] or []:
        a, b = m.get("player1"), m.get("player2")
        if not a or not b or a not in pdeck or b not in pdeck: continue
        w = m.get("winner")
        if w == a: ra, rb = 0, 1
        elif w == b: ra, rb = 1, 0
        elif w in (0, "0", None, "tie"): ra, rb = 2, 2
        else: continue
        for me, op, r in ((a, b, ra), (b, a, rb)):
            if me not in plist: continue
            dm, do = pdeck[me], pdeck[op]
            keys = ["all"] if dm != do else []
            if do in tech_opps: keys.append(opp_idx[do])
            for k in keys:
                base[(dm, k)][r] += 1
                for n in plist[me]:
                    if n in inc[dm]: withc[(dm, n, k)][r] += 1
tech = {"generated": out["generated"], "decks": {}}
for d in tech_arch:
    names = sorted(inc[d], key=lambda n: -inc[d][n][0])
    cards = []
    for n in names:
        rows = [[k if k != "all" else -1] + withc[(d, n, k)] for k in ["all"] + [opp_idx[o] for o in tech_opps]
                if sum(withc[(d, n, k)]) >= 5]
        if rows: cards.append([n, round(inc[d][n][0], 3), round(inc[d][n][1], 1), rows])
    tech["decks"][d] = {"lists": len(lists[d]),
                        "base": [[k if k != "all" else -1] + base[(d, k)] for k in ["all"] + [opp_idx[o] for o in tech_opps] if sum(base[(d, k)])],
                        "cards": cards}
json.dump(tech, open(os.path.join(os.path.dirname(OUT) or ".", "tech.json"), "w"), ensure_ascii=False, separators=(",", ":"))
print("tech:", len(tech_arch), "decks,", sum(len(v["cards"]) for v in tech["decks"].values()), "cards")

# ---------- anti-meta lab, phase 3 (Idee): weak spots and engines of the meta, and what goes with what ----------
# ideas.json: how many lists play each card (usage), what the most played decks depend on (abilities, tools, special
# energy, items, Rare Candy, Pokémon ex...) and the weakness of their main Pokémon, and for every Pokémon played in
# enough lists the cards that come with it most often (co-occurrence). Loaded only when the Idee tab opens.
all_lists = [l["list"] for d in lists for l in lists[d]]
NL = max(1, len(all_lists))
use = collections.Counter()
parsed = []
for L in all_lists:
    cs = list_cards(L); parsed.append(cs)
    for n in cs: use[n] += 1
pool_by_name = {}
for c in pool: pool_by_name.setdefault(c["n"], c)
def kind(n):
    c = pool_by_name.get(n); return c or {}
def deps(d):
    ls = [list_cards(l["list"]) for l in lists[d]]
    if not ls: return None
    acc = collections.Counter()
    for cs in ls:
        for n, q in cs.items():
            c = kind(n); st = c.get("st", []); s = c.get("s")
            if s == "P":
                if c.get("ab"): acc["abil"] += q
                if "ex" in st or "MEGA" in st or "Mega" in n.split(): acc["ex"] += q
                if "Stage 2" in st: acc["stage2"] += q
                if "Basic" in st: acc["basic"] += q
            elif s == "T":
                if "Pokémon Tool" in st: acc["tool"] += q
                elif "Item" in st: acc["item"] += q
                if n == "Rare Candy": acc["candy"] += q
            elif s == "E":
                if "Special" in st: acc["spe"] += q
                else: acc["energy"] += q
    return {k: round(v / len(ls), 1) for k, v in acc.items()}
def main_mons(d):
    out = []
    ls = [list_cards(l["list"]) for l in lists[d]]
    for ic in deck_icons.get(d, []):
        parts = ic.lower().split("-"); mega = "mega" in parts; base = [p for p in parts if p not in ("mega", "ex")][:1]
        if not base: continue
        cnt = collections.Counter()
        for cs in ls:
            for n, q in cs.items():
                w = re.sub(r"[^a-z0-9 ]", " ", n.lower()).split()
                if base[0] in w and (("mega" in w) == mega) and kind(n).get("s") == "P": cnt[n] += q
        if cnt:
            n = max(cnt, key=lambda k: (("ex" in kind(k).get("st", [])), cnt[k]))
            c = kind(n); out.append({"name": n, "w": c.get("w", []), "r": c.get("r", []), "t": c.get("t", [])})
    return out
# the cards a deck plays (in at least 20% of its lists): the site checks which ones a counter actually hits
def deck_cards(d):
    # cards with the same name can be different cards (e.g. Alakazam with or without an Ability): keep the print most played
    ls = [l["list"] for l in lists[d]]
    if not ls: return []
    cnt, cop, prints = collections.Counter(), collections.Counter(), collections.defaultdict(collections.Counter)
    for L in ls:
        seen = {}
        for sec in ("pokemon", "trainer", "energy"):
            for x in L.get(sec, []):
                n = card_name(x); seen[n] = seen.get(n, 0) + x["count"]
                c = resolve(x)
                if c: prints[n][f'{c["p"][0][0]} {c["p"][0][1]}'] += x["count"]
        for n, q in seen.items(): cnt[n] += 1; cop[n] += q
    out = []
    for n in sorted(cnt, key=lambda k: -cnt[k]):
        if cnt[n] / len(ls) < .2: continue
        pr = prints[n].most_common(1)[0][0] if prints[n] else ""
        out.append([n, round(cnt[n] / len(ls), 2), round(cop[n] / cnt[n], 1), pr])
    return out
idea_decks = lab_decks[:14]
co = {}
mon_lists = collections.defaultdict(list)
for cs in parsed:
    for n in cs:
        if kind(n).get("s") == "P": mon_lists[n].append(cs)
for n, ls in mon_lists.items():
    if len(ls) < 15: continue
    cnt = collections.Counter()
    for cs in ls:
        for m in cs:
            if m != n: cnt[m] += 1
    rows = []
    for m, k in cnt.items():
        rate = k / len(ls); base_rate = use[m] / NL
        if rate >= .25: rows.append((rate * min(3, rate / max(base_rate, .01)), m, round(rate, 2)))
    co[n] = [[m, r] for _, m, r in sorted(rows, reverse=True)[:16]]
ideas = {"generated": out["generated"], "lists": NL,
         "usage": {n: round(k / NL, 4) for n, k in use.items() if k / NL >= .001},
         "decks": [{"id": d, "name": deck_name[d], "share": round(players_by_deck[d] / max(1, total_players), 4), "deps": deps(d), "main": main_mons(d), "cards": deck_cards(d)} for d in idea_decks],
         "co": co,
         # main Pokémon of every archetype of the lab (the site works out the prize trade against your weak spots)
         "mains": {d: main_mons(d) for d in lab_decks},
         # the cards each archetype plays in at least 40% of its lists (its "kit": Tools, Stadiums, defensive Pokémon...)
         "kits": {d: [x[0] for x in deck_cards(d) if x[1] >= .4] for d in lab_decks}}
json.dump(ideas, open(os.path.join(os.path.dirname(OUT) or ".", "ideas.json"), "w"), ensure_ascii=False, separators=(",", ":"))
print("ideas:", len(ideas["usage"]), "cards in use,", len(co), "Pokémon with partners")

# ---------- anti-meta lab, card search: where a card is played and what comes with it ----------
# cards.json, loaded only when the Laboratorio is asked about a single card: for every card in at least 0.3% of the lists,
# the lab archetypes that play it ([deck id, share of that deck's lists, average copies]) and the cards
# found most often next to it (any kind of card, not only Pokémon), ranked by how much more often than usual.
deck_lists = {d: [list_cards(l["list"]) for l in lists[d]] for d in lab_decks}
where = collections.defaultdict(list)
for d in lab_decks:
    ls = deck_lists[d]
    if len(ls) < 10: continue
    cnt, cop = collections.Counter(), collections.Counter()
    for cs in ls:
        for n, q in cs.items(): cnt[n] += 1; cop[n] += q
    for n, k in cnt.items():
        if k / len(ls) >= .05: where[n].append([d, round(k / len(ls), 2), round(cop[n] / k, 1)])
card_lists = collections.defaultdict(list)
for cs in parsed:
    for n in cs: card_lists[n].append(cs)
cards_out = {"generated": out["generated"], "lists": NL, "cards": {}}
for n, k in use.items():
    if k / NL < .003: continue
    ls = card_lists[n]
    cnt = collections.Counter()
    for cs in ls:
        for m in cs:
            if m != n: cnt[m] += 1
    rows = []
    for m, j in cnt.items():
        rate = j / len(ls); base_rate = use[m] / NL
        if rate >= .3 and base_rate < .9: rows.append((rate * min(3, rate / max(base_rate, .01)), m, round(rate, 2)))
    copies = [cs[n] for cs in ls]
    cards_out["cards"][n] = {"u": round(k / NL, 4), "c": round(sum(copies) / len(copies), 1),
                             "w": sorted(where.get(n, []), key=lambda r: -r[1] * players_by_deck[r[0]])[:12],
                             "co": [[m, r] for _, m, r in sorted(rows, reverse=True)[:12]]}
json.dump(cards_out, open(os.path.join(os.path.dirname(OUT) or ".", "cards_meta.json"), "w"), ensure_ascii=False, separators=(",", ":"))
print("cards_meta:", len(cards_out["cards"]), "cards")

# ---------- simulator: one real, typical list per archetype ----------
# arch_lists.json, read by the simulator (poke-sim) to play against "the list everyone plays": for every archetype of the lab,
# among its recent lists with a non-negative record, the one closest to the average list (copies of each card), so it is
# a real 60-card list (playable as it is) and also the most representative one. Written in the Pokémon TCG Live format.
def ptcgl(L):
    out = []
    for sec, title in (("pokemon", "Pokémon"), ("trainer", "Trainer"), ("energy", "Energy")):
        rows = L.get(sec, [])
        if not rows: continue
        out.append(f"{title}: {sum(x['count'] for x in rows)}")
        out += [f"{x['count']} {x['name']} {x.get('set', '')} {x.get('number', '')}".strip() for x in rows]
        out.append("")
    return "\n".join(out).strip()
arch = []
for d in lab_decks:
    L = [l for l in lists[d] if sum(x["count"] for sec in ("pokemon", "trainer", "energy") for x in l["list"].get(sec, [])) == 60]
    if len(L) < 3: continue
    avg = collections.Counter()
    for l in L:
        for n, q in list_cards(l["list"]).items(): avg[n] += q / len(L)
    good = [l for l in L if l["w"] >= l["l"] and l["age"] <= 14] or L
    def dist(l):
        cs = list_cards(l["list"])
        return sum(abs(cs.get(n, 0) - avg[n]) for n in set(cs) | set(avg))
    # among the lists closest to the average (within 15%), the one with the best result
    dmin = min(dist(l) for l in good)
    near = [l for l in good if dist(l) <= dmin * 1.15 + 1]
    best = max(near, key=lambda l: (l["w"] - l["l"], -(l["placing"] or 999), l["players"]))
    arch.append({"id": d, "name": deck_name[d], "icons": deck_icons.get(d, []), "players": players_by_deck[d],
                 "share": round(players_by_deck[d] / max(1, total_players), 4), "lists": len(L),
                 "from": {"player": best["player"], "tournament": best["tournament"], "date": best["date"], "placing": best["placing"],
                          "record": f'{best["w"]}-{best["l"]}-{best["t"]}'},
                 "list": ptcgl(best["list"])})
json.dump({"generated": out["generated"], "decks": arch}, open(os.path.join(os.path.dirname(OUT) or ".", "arch_lists.json"), "w"), ensure_ascii=False, separators=(",", ":"))
print("arch_lists:", len(arch), "archetypes")
