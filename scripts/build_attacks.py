"""Attack sheets: the real damage of every attack in the card pool, read from its text.

usage: build_attacks.py data/cards.json data/attacks.json

For each attack: the base damage and how it changes. Bonuses against Pokémon ex / Evolution / Stage 2 / Basic are
kept apart (they depend on the target); coins are counted at their average (and the best case); "for each ..." effects
that depend on the board use a typical value written below (TYPICAL) and are marked as variable. Drawbacks (damage to
itself, can't attack next turn, discards its Energy) are noted. Attacks whose text the rules can't read are listed at
the end of the run: the important ones are written by hand in OVERRIDES.

Output: {card name: [[attack, cost (list of types), typical damage, best case, flags, extra], ...]}
  extra = {"ex": +dmg vs Pokémon ex, "evo": ..., "st2": ..., "basic": ..., "self": damage to itself}
  flags: "v" variable with the board, "c" coins, "n" can't attack next turn (or that attack), "d" discards its Energy,
         "w" ignores Weakness, "r" ignores Resistance, "b" also hits the Bench, "s" only hits the Bench, "?" not read.
"""
import json, math, re, sys

TYPICAL = {"opp_energy": 2, "own_energy_extra": 1, "bench": 4, "opp_bench": 4, "prizes_taken": 3, "counters_self": 0,
           "counters_opp": 3, "hand": 5, "tools": 1, "discard": 2}

# (card, attack) -> [typical, best, flags, extra]: written by hand from the card text when the rules can't read it
OVERRIDES = {
    # typical, best, flags, extra — numbers from the card text, with the board counts written next to each one
    ("Mega Kangaskhan ex", "Rapid-Fire Combo"): [250, 400, "c", {}],          # 200 + 50 per heads until tails: on average 1 heads
    ("Dragapult ex", "Phantom Dive"): [200, 200, "b", {}],                      # 200, plus 6 damage counters spread on the Bench
    ("Teal Mask Ogerpon ex", "Myriad Leaf Shower"): [180, 270, "v", {}],        # 30 + 30 per Energy on both Active: 3 own + 2 = 5 (best 8)
    ("Mega Rayquaza ex", "Storm Emerald"): [300, 500, "v", {}],                 # 50 per Fire/Lightning Energy on all yours: 6 (best 10)
    ("Hydrapple ex", "Syrup Storm"): [210, 330, "v", {}],                       # 30 + 30 per Grass Energy on all yours: 6 (best 10)
    ("Mega Gardevoir ex", "Mega Symphonia"): [250, 400, "v", {}],               # 50 per Psychic Energy on all yours: 5 (best 8)
    ("Team Rocket's Porygon2", "R Command"): [80, 160, "v", {}],                # 20 per Team Rocket Supporter in the discard: 4 (best 8)
    ("Team Rocket's Porygon-Z", "R Command"): [80, 160, "v", {}],
    ("Passimian", "Coordinated Throwing"): [100, 120, "v", {}],                 # 20 per your Basic in play: 5 (best 6)
    ("Cacturne", "Punishing Needles"): [160, 260, "v", {}],                     # 10 + 50 per opponent Pokémon with an Ability: 3 (best 5)
    ("Ethan's Typhlosion", "Buddy Blast"): [160, 280, "v", {}],                 # 40 + 60 per Ethan's Adventure in the discard: 2 (best 4)
    ("Team Rocket's Spidops", "Rocket Rush"): [120, 180, "v", {}],              # 30 per Team Rocket Pokémon in play: 4 (best 6)
    ("Beedrill ex", "Rumbling Bees"): [220, 330, "v", {}],                      # 110 per Beedrill in play: 2 (best 3)
    ("Ceruledge ex", "Abyssal Flames"): [150, 270, "v", {}],                    # 30 + 20 per Energy card in the discard: 6 (best 12)
    ("Mega Chandelure ex", "Phantom Maze"): [230, 330, "v", {}],                # 130 + 50 per Colorless in the opponent's Retreat: 2 (best 4)
    ("Mamoswine ex", "Rumbling March"): [220, 300, "v", {}],                    # 180 + 40 per Stage 2 on the Bench: 1 (best 3)
    ("Team Rocket's Hypno", "Bench Manipulation"): [160, 400, "cwr", {}],       # 80 per tails, one coin per opponent Benched Pokémon: 4 coins
    ("Mega Heracross ex", "Juggernaut Horn"): [100, 330, "v", {}],
    ("Raging Bolt ex", "Bellowing Thunder"): [280, 420, "v", {}],               # 70 per Basic Energy discarded from your Pokémon: 4 (best 6)
    # flags: "q" = needs a condition to work at all (otherwise it does nothing)              # 100 + the damage it took last turn
}

def num(x):
    m = re.search(r"\d+", x or ""); return int(m.group()) if m else 0

def read(card, a):
    name, cost, dmg, text = a[0], a[1] or [], a[2] or "", a[3] or ""
    t = text.lower().replace("pokémon", "pokemon").replace("’", "'")
    base = num(dmg); mode = re.sub(r"[\d\s]", "", dmg)          # "", "+", "×", "-"
    typ, hi, flags, extra = base, base, set(), {}
    if (card, name) in OVERRIDES:
        o = OVERRIDES[(card, name)]; return o[0], o[1], o[2], o[3]
    # bonuses against a kind of target
    for key, rx in (("ex", r"is a pokemon ex(?: or pokemon v)?, this attack does (\d+) more damage"),
                    ("evo", r"is an evolution pokemon, this attack does (\d+) more damage"),
                    ("st2", r"is a stage 2 pokemon, this attack does (\d+) more damage"),
                    ("basic", r"is a basic pokemon, this attack does (\d+) more damage")):
        m = re.search(rx, t)
        if m: extra[key] = int(m.group(1))
    m = re.search(r"isn't a pokemon ex, this attack does nothing", t)
    if m: extra["onlyEx"] = 1
    m = re.search(r"also does (\d+) damage to itself", t)
    if m: extra["self"] = int(m.group(1))
    if re.search(r"during your next turn, this pokemon can't (attack|use)", t): flags.add("n")
    if re.search(r"discard (all|\d+|an|2|3) (basic )?(\w+ )?energy (cards? )?from this pokemon", t): flags.add("d")
    if re.search(r"isn't affected by weakness", t): flags.add("w")
    if re.search(r"(if [^.]*, this attack does nothing|can't use this attack unless|you can use this attack only if)", t) and "if tails" not in t: flags.add("q")
    if re.search(r"(weakness or resistance|isn't affected by resistance|weakness and resistance)", t) and "isn't affected" in t: flags.add("r")
    if re.search(r"(also does \d+ damage to (\d+|each) of your opponent's benched|damage counters on your opponent's benched)", t): flags.add("b")
    if mode == "" and base == 0 and re.search(r"does \d+ damage to (\d+|each) of your opponent's (benched )?pokemon", t): flags.add("s")
    # coins
    m = re.search(r"flip (\d+|a|2|3|4|5) coins?\. this attack does (\d+) damage for each heads", t)
    if m:
        n = 1 if m.group(1) == "a" else int(m.group(1)); per = int(m.group(2))
        return per * n / 2, per * n, "".join(sorted(flags | {"c"})), extra
    m = re.search(r"flip a coin until you get tails\. this attack does (\d+) (more )?damage for each heads", t)
    if m:
        per = int(m.group(1)); return base + per, base + per * 4, "".join(sorted(flags | {"c"})), extra
    m = re.search(r"flip (\d+|a) coins?\. this attack does (\d+) more damage for each heads", t)
    if m:
        n = 1 if m.group(1) == "a" else int(m.group(1)); per = int(m.group(2))
        return base + per * n / 2, base + per * n, "".join(sorted(flags | {"c"})), extra
    m = re.search(r"if heads, this attack does (\d+) more damage", t)
    if m: return base + int(m.group(1)) / 2, base + int(m.group(1)), "".join(sorted(flags | {"c"})), extra
    if re.search(r"flip a coin\. if tails, this attack does nothing", t): return base / 2, base, "".join(sorted(flags | {"c"})), extra
    # "for each" that depend on the board (typical value, best case)
    each = [
        (r"(\d+) (more )?damage for each energy attached to your opponent's active pokemon", TYPICAL["opp_energy"], 5),
        (r"(\d+) (more )?damage for each energy attached to all of your opponent's pokemon", 4, 8),
        (r"(\d+) (more )?damage for each energy attached to this pokemon", len(cost) + TYPICAL["own_energy_extra"], len(cost) + 3),
        (r"(\d+) (more )?damage for each damage counter on this pokemon", TYPICAL["counters_self"], 12),
        (r"(\d+) (more )?damage for each damage counter on your opponent's active pokemon", TYPICAL["counters_opp"], 10),
        (r"(\d+) (more )?damage for each of your benched pokemon", TYPICAL["bench"], 5),
        (r"(\d+) (more )?damage for each of your pokemon in play", TYPICAL["bench"] + 1, 6),
        (r"(\d+) (more )?damage for each of your opponent's benched pokemon", TYPICAL["opp_bench"], 5),
        (r"(\d+) (more )?damage for each benched pokemon \(both", TYPICAL["bench"] + TYPICAL["opp_bench"], 10),
        (r"(\d+) (more )?damage for each prize card (your opponent has|you have) taken", TYPICAL["prizes_taken"], 5),
        (r"(\d+) (more )?damage for each card in your opponent's hand", TYPICAL["hand"], 9),
        (r"(\d+) (more )?damage for each pokemon tool attached", TYPICAL["tools"], 3),
        (r"(\d+) (more )?damage for each card you discarded", TYPICAL["discard"], 4),
        (r"(\d+) (more )?damage for each of your opponent's pokemon ex(?: and pokemon v)? in play", 2, 4),
    ]
    # "for each <Type> Energy attached to this Pokémon": that type in the cost, plus one
    m = re.search(r"(\d+) (more )?damage for each (grass|fire|water|lightning|psychic|fighting|darkness|metal|dragon) energy attached to this pokemon", t)
    if m:
        per = int(m.group(1)); k = max(1, sum(1 for x in cost if x.lower() == m.group(3)) + 1); b0 = base if (m.group(2) or mode == "+") else 0
        return b0 + per * k, b0 + per * (k + 2), "".join(sorted(flags | {"v"})), extra
    for rx, k_typ, k_hi in each:
        m = re.search(rx, t)
        if m:
            per = int(m.group(1)); more = bool(m.group(2)) or mode == "+"
            b0 = base if more else 0
            return b0 + per * k_typ, b0 + per * k_hi, "".join(sorted(flags | {"v"})), extra
    if re.search(r"if (your opponent's active pokemon already has any damage counters|any of your pokemon were knocked out|a stadium is in play|this pokemon has a pokemon tool|this pokemon moved from your bench|your opponent's active pokemon is poisoned|your opponent has \d+ or fewer prize|this pokemon has at least \d+ extra energy|this pokemon evolved from)[^.]*, this attack does (\d+) more damage", t):
        m = re.search(r"this attack does (\d+) more damage", t)
        return base, base + int(m.group(1)), "".join(sorted(flags | {"v"})), extra
    if mode == "-" and re.search(r"(\d+) less damage for each damage counter on this pokemon", t):
        return base, base, "".join(sorted(flags | {"v"})), extra
    # any other condition ("if ..., this attack does N more damage", "you may ... N more damage"): typical = base, best = base + N
    m = re.search(r"(?:if |you may )[^.]*?(?:this attack )?do(?:es)? (\d+) more damage", t)
    if m and mode == "+":
        return base, base + int(m.group(1)), "".join(sorted(flags | {"v"})), extra
    # any other "N damage for each ...": a cautious estimate (2 of them), best case 5; marked variable
    m = re.search(r"(\d+) (more )?damage for each", t)
    if m and mode in ("+", "×"):
        per = int(m.group(1)); b0 = base if mode == "+" else 0
        return b0 + per * 2, b0 + per * 5, "".join(sorted(flags | {"v", "e"})), extra
    if mode in ("+", "×") and not extra:
        flags.add("?")
    return typ, hi, "".join(sorted(flags)), extra

def main(src, out):
    cards = json.load(open(src, encoding="utf-8"))
    res, unread = {}, []
    for c in cards:
        if c.get("s") != "P" or c["n"] in res: continue
        rows = []
        for a in c.get("at", []):
            typ, hi, flags, extra = read(c["n"], a)
            if "?" in flags: unread.append((c["n"], a[0], a[2], a[3][:120]))
            rows.append([a[0], a[1] or [], typ if typ is None else round(typ), hi if hi is None else round(hi), flags, extra])
        res[c["n"]] = rows
    json.dump({"typical": TYPICAL, "cards": res}, open(out, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(len(res), "Pokémon,", sum(len(v) for v in res.values()), "attacks,", len(unread), "not read")
    for u in unread: print("  ?", *u)

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
