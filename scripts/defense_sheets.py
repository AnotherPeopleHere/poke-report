"""Defensive card sheets (written by hand from the exact card text) merged into data/tags.json under "defense".

usage: defense_sheets.py data/tags.json
hp = HP added (or removed); red = damage taken reduced by; who = self (its own Ability) / team (your Pokémon, while it is in
play) / attached (Tool or Energy on that Pokémon) / both (Stadium, both players); frm = only against attacks from
"ex" / "mega" / "ability" / "tool" / a list of types; sel = which Pokémon it protects; once = only the first hit.
"""
import json, sys
A = lambda **k: k
DEF = {
    # HP bonuses
    "Hero's Cape": A(hp=100, who="attached", via="tool", ace=True),   # ACE SPEC: one per deck, on its main attacker
    "Growing Grass Energy": A(hp=20, who="attached", via="energy", sel=A(types=["Grass"])),
    "Cynthia's Power Weight": A(hp=70, who="attached", via="tool", sel=A(prefix="Cynthia's")),
    "Ancient Booster Energy Capsule": A(hp=60, who="attached", via="tool", sel=A(ancient=True)),
    "Lively Stadium": A(hp=30, who="both", via="stadium", sel=A(basic=True)),
    "Gravity Mountain": A(hp=-30, who="both", via="stadium", sel=A(stage2=True)),
    "Ludicolo": A(hp=40, who="team", via="ability"),
    "Ange Floette": A(hp=150, who="both", via="stadium", sel=A(prefix="Mega Floette")),
    "Okidogi": A(hp=100, who="self", via="ability", cond="con Energia Oscurità"),
    "Tyrantrum": A(hp=150, who="self", via="ability", cond="con Energia speciale"),
    "Conkeldurr": A(hp=80, who="self", via="ability", cond="+40 per Energia Lotta: 2"),
    # damage reduction on itself
    "Kakuna": A(red=20, who="self", via="ability"), "Turtwig": A(red=20, who="self", via="ability"), "Furfrou": A(red=20, who="self", via="ability"),
    "Tangrowth": A(red=30, who="self", via="ability"), "Mudsdale": A(red=30, who="self", via="ability"), "Dubwool": A(red=30, who="self", via="ability"),
    "Cetitan": A(red=30, who="self", via="ability"), "Mega Diancie ex": A(red=30, who="self", via="ability"), "Bouffalant ex": A(red=30, who="self", via="ability"),
    "Regirock": A(red=30, who="self", via="ability", cond="con Energia"), "Steelix": A(red=60, who="self", via="ability", cond="a PS pieni", once=True),
    # damage reduction for the team
    "Bronzong": A(red=10, who="team", via="ability"),
    "Bouffalant": A(red=60, who="team", via="ability", sel=A(basic=True, types=["Colorless"]), cond="con un altro Bouffalant in gioco"),
    "Klinklang": A(red=20, who="team", via="ability", cond="con Energia Metallo", sel=A(types=["Metal"])),
    "Aurorus": A(red=50, who="team", via="ability", cond="con Energia Acqua", sel=A(types=["Water"])),
    "Full Metal Lab": A(red=30, who="both", via="stadium", sel=A(types=["Metal"])),
    "Granite Cave": A(red=30, who="both", via="stadium", sel=A(prefix="Steven's")),
    "Steven's Carbink": A(red=30, who="team", via="ability", sel=A(prefix="Steven's")),
    # Tools against some attackers
    "Custom Vest": A(red=60, who="attached", via="tool", frm="mega", sel=A(notMega=True)),
    "Sacred Charm": A(red=30, who="attached", via="tool", frm="ability"),
    "Thick Scale": A(red=50, who="attached", via="tool", frm=["Grass", "Fire", "Water", "Lightning"], sel=A(types=["Dragon"])),
    "Haban Berry": A(red=60, who="attached", via="tool", frm=["Dragon"], once=True),
    "Occa Berry": A(red=60, who="attached", via="tool", frm=["Fire"], once=True),
    "Passho Berry": A(red=60, who="attached", via="tool", frm=["Water"], once=True),
    "Payapa Berry": A(red=60, who="attached", via="tool", frm=["Psychic"], once=True),
    "Colbur Berry": A(red=60, who="attached", via="tool", frm=["Darkness"], once=True),
    "Babiri Berry": A(red=60, who="attached", via="tool", frm=["Metal"], once=True),
    "Garbodor": A(red=20, who="team", via="ability", frm="tool", cond="se l'attaccante ha un Oggetto"),
}
if __name__ == "__main__":
    p = sys.argv[1]; t = json.load(open(p, encoding="utf-8")); t["defense"] = DEF; t["version"] = 2
    json.dump(t, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print(len(DEF), "defensive sheets")
