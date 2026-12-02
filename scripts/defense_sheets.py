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
# Offensive sheets: more damage (added BEFORE Weakness and Resistance, as all these cards say). add = extra damage;
# who = attached (Tool / Energy on the attacker) / self (its own Ability) / team (your Pokémon, while it is in play) /
# turn (a Supporter or Item for that turn: the best one counts); vs = only against "ex" / "ability" (a Pokémon with an Ability);
# sel = which attackers get it; ace = ACE SPEC (one per deck: only the main attacker); cond = a condition, noted on the site.
OFF = {
    "Black Belt's Training": A(add=40, who="turn", via="supporter", vs="ex"),
    "Kieran": A(add=30, who="turn", via="supporter", vs="ex"),
    "Gladion's Final Battle": A(add=80, who="turn", via="supporter", sel=A(norulebox=True), cond="ultima carta in mano"),
    "Premium Power Pro": A(add=30, who="turn", via="item", sel=A(types=["Fighting"])),
    "Brave Bangle": A(add=30, who="attached", via="tool", vs="ex", sel=A(norulebox=True)),
    "Maximum Belt": A(add=50, who="attached", via="tool", vs="ex", ace=True),
    "Light Ball": A(add=50, who="attached", via="tool", vs="ex", sel=A(name="Pikachu ex")),
    "Future Booster Energy Capsule": A(add=20, who="attached", via="tool", sel=A(future=True)),
    "Hop's Choice Band": A(add=30, who="attached", via="tool", sel=A(prefix="Hop's")),
    "Binding Mochi": A(add=40, who="attached", via="tool", cond="se è Avvelenato"),
    "Voltaic Lightning Energy": A(add=20, who="energy", via="energy", sel=A(types=["Lightning"])),
    "Iron Crown ex": A(add=20, who="team", via="ability", sel=A(future=True, notName="Iron Crown ex")),
    "Cynthia's Roserade": A(add=30, who="team", via="ability", sel=A(prefix="Cynthia's")),
    "Hop's Snorlax": A(add=30, who="team", via="ability", sel=A(prefix="Hop's")),
    "Postwick": A(add=30, who="team", via="stadium", sel=A(prefix="Hop's")),
    "Serperior ex": A(add=20, who="team", via="ability"),
    "Garganacl": A(add=30, who="team", via="ability", sel=A(types=["Fighting"])),
    "Okidogi": A(add=100, who="self", via="ability", cond="con Energia Oscurità"),
    "Annihilape": A(add=120, who="self", via="ability", cond="con 2+ segnalini danno"),
    "Galvantula": A(add=50, who="self", via="ability", vs="ability"),
    "Seviper": A(add=120, who="self", via="ability", cond="con un Mega Oscurità in gioco"),
    "Feraligatr": A(add=120, who="self", via="ability", cond="mettendosi 5 segnalini danno"),
}
# cards of the attacker's deck that switch off the defender's protections
SHUT = {
    "Jamming Tower": A(off="tools", via="stadium"),       # Pokémon Tools have no effect (both players)
    "Tool Scrapper": A(off="tools", via="item"),          # discards up to 2 Tools
    "Team Rocket's Watchtower": A(off="abilities", sel=A(types=["Colorless"]), via="stadium"),
    "Legendary Pyroduct": A(off="abilities", sel=A(evolution=True), via="stadium"),
}
if __name__ == "__main__":
    p = sys.argv[1]; t = json.load(open(p, encoding="utf-8")); t["defense"] = DEF; t["offense"] = OFF; t["shut"] = SHUT; t["version"] = 3
    json.dump(t, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print(len(DEF), "defensive,", len(OFF), "offensive,", len(SHUT), "shut-off sheets")
