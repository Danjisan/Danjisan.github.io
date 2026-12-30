"""Școlile cu clasele 1–12 pentru harta din Lumea Online, câte un fișier pe județ.

Sursa: Eurostat GISCO, education services, făcută din rețeaua școlară 2024-2025 a Ministerului Educației (CC BY 4.0),
https://gisco-services.ec.europa.eu/pub/education/last/csv/RO.csv

    python tools/map/build_schools.py <fișierul descărcat>

Telefoanele și emailurile din sursă nu se păstrează.
"""
import csv
import json
import math
import os
import re
import sys
from collections import Counter, defaultdict

COUNTIES = "src/content/romania/counties.json"
OUT = "src/content/romania/schools"
# Marginile României din fișierul Natural Earth folosit de build_counties.py
WEST, SOUTH, EAST, NORTH = 20.242826, 43.650050, 29.699555, 48.274832
# Prima parte a codului SIIIR e codul SIRUTA al județului.
SIRUTA = dict(zip(
    [*range(1, 41), 51, 52],
    "AB AR AG BC BH BN BT BV BR BZ CS CJ CT CV DB DJ GL GJ HR HD IL IS IF MM MH MS NT OT PH SM SJ SB SV TR TM TL VS VL VN B CL GR".split(),
))
NEAR = 0.08  # cât poate cădea un punct în afara conturului simplificat (unități de hartă; 0,1 = circa 7 km)
TOGETHER = 0.3
APART = 0.003  # școlile din aceeași clădire se răsfiră puțin, ca să se poată atinge fiecare
SMALL = {"DE", "CEL", "CEA", "LUI", "DIN", "CU", "ȘI", "LA", "PE", "AL", "A", "ALE", "PENTRU", "ÎN", "COMUNA", "COM", "SAT", "MUNICIPIUL", "ORAȘ", "ORAȘUL", "SATUL"}


def project(lon, lat):
    scale = 10 / (EAST - WEST)
    squeeze = math.cos(math.radians((SOUTH + NORTH) / 2))
    return (lon - (WEST + EAST) / 2) * scale, (lat - (SOUTH + NORTH) / 2) * scale / squeeze


def tidy(text):
    text = text.replace("ş", "ș").replace("Ş", "Ș").replace("ţ", "ț").replace("Ţ", "Ț")
    text = re.sub(r"''|[\"“”„«»]|(?<!\w)['’‘]|['’‘](?!\w)", '"', text)
    text = re.sub(r"\bNR\s*\.?\s*(?=\d)", "NR. ", text)
    return re.sub(r"\s+", " ", re.sub(r"\s+,", ",", text)).strip(" ,")


def title(text):
    """Din majuscule în scriere obișnuită: Școala Gimnazială „Ion Creangă” Bacău."""
    def word(match):
        w = match.group()
        if re.fullmatch(r"[IVX]{2,}", w):
            return w
        return w.lower() if w in SMALL and match.start() else w[0] + w[1:].lower()
    out = re.sub(r"[^\W\d_]+", word, tidy(text).upper())
    # Ghilimele românești, pe perechi; una rămasă singură dispare.
    if out.count('"') % 2:
        out = out[::-1].replace('"', "", 1)[::-1]
    parts = out.split('"')
    out = "".join(p if i % 2 == 0 else f"„{p.strip()}”" for i, p in enumerate(parts))
    out = re.sub(r"(?<=[^\s(])„", " „", out)
    out = re.sub(r"(?<=[a-zăâîșț]\.)(?=[^\W\d_])", " ", out)
    return re.sub(r"”(?=\w)", "” ", re.sub(r"\s+", " ", out)).strip()


def levels(row):
    """Clasele: p = primar, g = gimnaziu, l = liceu."""
    found = set(row["levels"].split("-"))
    kept = "".join(letter for level, letter in (("1", "p"), ("2", "g"), ("3", "l")) if level in found)
    if kept or row["levels"]:
        return kept
    name = tidy(row["name"]).upper()
    if re.search(r"POSTLICEAL|GRĂDINI|PALATUL|CLUB", name):
        return ""
    return "l" if re.search(r"LICEU|COLEGIU", name) else "pg" if re.search(r"ȘCOAL|ȘCOLAR", name) else ""


def clues(row, code, city):
    """Ce leagă o unitate de vecinele ei: localitatea, școala de care ține, codul poștal"""
    return [("localitate", code, city), ("școală", code, title(row["name"])), ("cod poștal", code, row["postcode"])]


def pairs(flat):
    return list(zip(flat[::2], flat[1::2]))


def within(p, ring):
    hit = False
    for (ax, ay), (bx, by) in zip(ring, ring[1:] + ring[:1]):
        if (ay > p[1]) != (by > p[1]) and p[0] < (bx - ax) * (p[1] - ay) / (by - ay) + ax:
            hit = not hit
    return hit


def edge(p, rings):
    """Cel mai apropiat loc de pe contur"""
    best = None
    for ring in rings:
        for (ax, ay), (bx, by) in zip(ring, ring[1:] + ring[:1]):
            dx, dy = bx - ax, by - ay
            t = max(0, min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / ((dx * dx + dy * dy) or 1)))
            q = (ax + t * dx, ay + t * dy)
            if best is None or math.dist(p, q) < math.dist(p, best):
                best = q
    return best


def main():
    with open(COUNTIES, encoding="utf-8") as f:
        counties = {c["code"]: c for c in json.load(f)}
    with open(sys.argv[1], encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))
    shape = {code: [pairs(c["outline"]), *map(pairs, c["holes"])] for code, c in counties.items()}
    inside = lambda p, code: within(p, shape[code][0]) and not any(within(p, h) for h in shape[code][1:])

    def settle(p, code):
        """Locul din județ: cel dat, împins puțin înăuntru dacă a căzut lângă graniță; None = greșit."""
        if inside(p, code):
            return p
        q = edge(p, shape[code])
        if math.dist(p, q) > NEAR:
            return None
        for step in (0.01, 0.02, 0.004, 0.04):
            for turn in range(16):
                r = (q[0] + step * math.cos(turn * math.pi / 8), q[1] + step * math.sin(turn * math.pi / 8))
                if inside(r, code):
                    return r
        return None

    stats = Counter()
    hints = {}
    places = defaultdict(list)
    schools = {}
    for row in rows:
        siiir = row["id"][3:]
        code = SIRUTA[int(siiir[:-8])]
        city = re.sub(r"București (?=Sector)", "București, ", title(row["city"]))
        p = settle(project(float(row["lon"]), float(row["lat"])), code)
        if p:
            for clue in clues(row, code, city):
                places[clue].append(p)
        kept = levels(row)
        if not kept:
            continue
        stats["unități cu clasele 1–12"] += 1
        # Aceeași școală, cu mai multe clădiri în aceeași localitate, e un singur punct.
        key = (code, title(row["name"]), city)
        hints[key] = clues(row, code, city)
        old = schools.get(key)
        if old:
            stats["clădiri unite"] += 1
            first = min(old, (siiir, "", p), key=lambda s: s[0])
            schools[key] = (first[0], "".join(l for l in "pgl" if l in old[1] + kept), first[2] or old[2] or p)
        else:
            schools[key] = (siiir, kept, p)

    result = defaultdict(list)
    lost = []
    for (code, name, city), (siiir, kept, p) in schools.items():
        if not p:
            # Coordonatele cad în alt județ, de obicei la un sat cu același nume. Se pune la mijlocul celorlalte unități
            # din aceeași localitate sau comună, dacă acestea stau împreună.
            for clue in hints[(code, name, city)]:
                near = places[clue]
                middle = [sorted(q[i] for q in near)[len(near) // 2] for i in (0, 1)] if near else None
                if middle and all(math.dist(q, middle) < TOGETHER for q in near):
                    break
            else:
                stats["scoase, fără loc sigur"] += 1
                lost.append((code, siiir, name, city, kept))
                continue
            p = settle(middle, code)
            stats[f"mutate după {clue[0]}"] += 1
        result[code].append([siiir, name, city, kept, *p])

    os.makedirs(OUT, exist_ok=True)
    size = 0
    for code in counties:
        taken = []
        for school in sorted(result[code], key=lambda s: s[0]):
            x, y = (round(v, 4) for v in school[4:])
            for i in range(1, 400):
                if inside((x, y), code) and all(math.dist((x, y), q) >= APART for q in taken):
                    break
                reach, turn = APART * 0.6 * math.sqrt(i), i * 2.39996
                x, y = round(school[4] + reach * math.cos(turn), 4), round(school[5] + reach * math.sin(turn), 4)
            taken.append((x, y))
            school[4:] = [x, y]
        result[code].sort(key=lambda s: (s[2], s[1]))
        text = "[\n" + ",\n".join(json.dumps(s, ensure_ascii=False, separators=(",", ":")) for s in result[code]) + "\n]\n"
        with open(f"{OUT}/{code}.json", "w", encoding="utf-8", newline="\n") as f:
            f.write(text)
        size += len(text.encode())
    print(sum(map(len, result.values())), "școli,", size // 1024, "KB;", dict(stats))
    print({code: len(result[code]) for code in counties})
    if "--pierdute" in sys.argv:
        print(*lost, sep="\n")


if __name__ == "__main__":
    main()
