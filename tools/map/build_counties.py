"""Conturul județelor pentru harta din Lumea Online.

Sursa: Natural Earth, admin 1, 1:10m (domeniu public),
https://github.com/nvkelso/natural-earth-vector (ne_10m_admin_1_states_provinces.geojson).

    python tools/map/build_counties.py <fișierul descărcat>

Granițele comune se simplifică o singură dată, ca județele vecine să rămână lipite.
"""
import json
import math
import sys
from collections import Counter

OUT = "src/content/romania/counties.json"
TOLERANCE = 0.022  # unități de hartă; România are 10 pe lățime
NAMES = {
    "AB": "Alba", "AR": "Arad", "AG": "Argeș", "BC": "Bacău", "BH": "Bihor", "BN": "Bistrița-Năsăud",
    "BT": "Botoșani", "BV": "Brașov", "BR": "Brăila", "B": "București", "BZ": "Buzău", "CS": "Caraș-Severin",
    "CL": "Călărași", "CJ": "Cluj", "CT": "Constanța", "CV": "Covasna", "DB": "Dâmbovița", "DJ": "Dolj",
    "GL": "Galați", "GR": "Giurgiu", "GJ": "Gorj", "HR": "Harghita", "HD": "Hunedoara", "IL": "Ialomița",
    "IS": "Iași", "IF": "Ilfov", "MM": "Maramureș", "MH": "Mehedinți", "MS": "Mureș", "NT": "Neamț",
    "OT": "Olt", "PH": "Prahova", "SM": "Satu Mare", "SJ": "Sălaj", "SB": "Sibiu", "SV": "Suceava",
    "TR": "Teleorman", "TM": "Timiș", "TL": "Tulcea", "VS": "Vaslui", "VL": "Vâlcea", "VN": "Vrancea",
}


def simplify(points):
    """Douglas–Peucker pe o linie deschisă."""
    if len(points) < 3:
        return points
    (ax, ay), (bx, by) = points[0], points[-1]
    length = math.hypot(bx - ax, by - ay)
    best, index = 0.0, 0
    for i in range(1, len(points) - 1):
        x, y = points[i]
        d = (abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / length) if length else math.hypot(x - ax, y - ay)
        if d > best:
            best, index = d, i
    if best <= TOLERANCE:
        return [points[0], points[-1]]
    return simplify(points[: index + 1])[:-1] + simplify(points[index:])


def area(ring):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:] + ring[:1])) / 2


def centroid(ring):
    k = area(ring) * 6
    pairs = list(zip(ring, ring[1:] + ring[:1]))
    return [sum((a[i] + b[i]) * (a[0] * b[1] - b[0] * a[1]) for a, b in pairs) / k for i in (0, 1)]


def main():
    with open(sys.argv[1], encoding="utf-8") as f:
        features = [x for x in json.load(f)["features"] if x["properties"]["adm0_a3"] == "ROU"]
    raw = {x["properties"]["iso_3166_2"][3:]: x["geometry"]["coordinates"] for x in features}
    assert set(raw) == set(NAMES) and all(x["geometry"]["type"] == "Polygon" for x in features)

    every = [c for rings in raw.values() for c in rings[0]]
    west, east = min(c[0] for c in every), max(c[0] for c in every)
    south, north = min(c[1] for c in every), max(c[1] for c in every)
    scale = 10 / (east - west)
    squeeze = math.cos(math.radians((south + north) / 2))
    project = lambda c: ((c[0] - (west + east) / 2) * scale, (c[1] - (south + north) / 2) * scale / squeeze)

    rings = {(code, i): [project(c) for c in ring[:-1]] for code, rs in raw.items() for i, ring in enumerate(rs)}
    owners = {}
    for key, ring in rings.items():
        for p in ring:
            owners.setdefault(p, set()).add(key)

    done = {}
    for key, ring in rings.items():
        # Se taie unde se schimbă vecinii: bucata dintre două tăieturi e aceeași în ambele județe.
        n = len(ring)
        cuts = [i for i in range(n) if len(owners[ring[i]]) > 2
                or owners[ring[i]] != owners[ring[i - 1]] and len(owners[ring[i]]) >= len(owners[ring[i - 1]])
                or owners[ring[i]] != owners[ring[(i + 1) % n]] and len(owners[ring[i]]) >= len(owners[ring[(i + 1) % n]])]
        if len(cuts) < 2:
            first = min(range(n), key=lambda i: ring[i])
            cuts = sorted({first, max(range(n), key=lambda i: math.dist(ring[i], ring[first]))})
        out = []
        for a, b in zip(cuts, cuts[1:] + [cuts[0] + n]):
            arc = [ring[i % n] for i in range(a, b + 1)]
            flip = arc[0] > arc[-1]
            line = simplify(arc[::-1] if flip else arc)
            out += (line[::-1] if flip else line)[:-1]
        done[key] = out

    counties = []
    for code in sorted(NAMES, key=lambda c: c):
        outer = done[(code, 0)]
        holes = [done[key] for key in done if key[0] == code and key[1] > 0]
        if area(outer) < 0:
            outer.reverse()
        flat = lambda ring: [round(v, 3) for p in ring for v in p]
        counties.append({"code": code, "name": NAMES[code], "center": [round(v, 3) for v in centroid(outer)],
                         "outline": flat(outer), "holes": [flat(h) for h in holes]})
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write("[\n" + ",\n".join(json.dumps(c, ensure_ascii=False, separators=(",", ":")) for c in counties) + "\n]\n")

    edges = Counter()
    for ring in done.values():
        for a, b in zip(ring, ring[1:] + ring[:1]):
            edges[frozenset((a, b))] += 1
    total = sum(area(r) for (c, i), r in done.items() if i == 0)
    print(len(counties), "județe,", sum(len(r) for r in done.values()), "puncte; muchii comune", edges and
          sum(v == 2 for v in edges.values()), "/ de margine", sum(v == 1 for v in edges.values()), "arie", round(total, 2))


if __name__ == "__main__":
    main()
