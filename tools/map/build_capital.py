"""Granița Bucureștiului (și golul din Ilfov), din sectoarele lui: în Natural Earth e prea aproximativă pentru cât de
aproape se vede orașul. Se rulează după build_counties.py și înainte de build_schools.py.

Sursa: ANCPI, „AU Unități administrative” (CC BY 4.0), sectoarele nesimplificate, GeoJSON WGS84.

    python -X utf8 tools/map/build_capital.py sectoare.json
"""
import json
import sys

from build_counties import OUT, area, centroid
from build_schools import project, within
from build_towns import simplify


def main():
    with open(sys.argv[1], encoding="utf-8") as f:
        sectors = json.load(f)["features"]
    assert len(sectors) == 6
    sides = set()
    for sector in sectors:
        shape = sector["geometry"]
        for part in shape["coordinates"] if shape["type"] == "MultiPolygon" else [shape["coordinates"]]:
            ring = [tuple(c[:2]) for c in part[0]]
            sides |= set(zip(ring, ring[1:]))
    # Latura dintre două sectoare apare de două ori, în sensuri opuse; rămâne doar marginea orașului.
    following = {a: b for a, b in sides if (b, a) not in sides}
    loops = []
    while following:
        start = point = next(iter(following))
        loop = [start]
        while (point := following.pop(point, None)) not in (None, start):
            loop.append(point)
        loops.append([project(*c) for c in loop])
    ring = max(loops, key=lambda r: abs(area(r)))
    print(len(loops), "margini; cea mare are", round(abs(area(ring)) / sum(abs(area(r)) for r in loops) * 100, 2), "% din arie")

    half = len(ring) // 2
    ring = simplify(ring[: half + 1])[:-1] + simplify(ring[half:] + ring[:1])[:-1]
    if area(ring) < 0:
        ring.reverse()
    with open(OUT, encoding="utf-8") as f:
        counties = json.load(f)
    by = {c["code"]: c for c in counties}
    around = by["IF"]["outline"]
    around = list(zip(around[::2], around[1::2]))
    assert all(within(p, around) for p in ring), "Bucureștiul iese din Ilfov"
    flat = lambda points: [round(v, 4) for p in points for v in p]
    by["B"]["outline"] = flat(ring)
    by["B"]["center"] = [round(v, 3) for v in centroid(ring)]
    by["IF"]["holes"] = [flat(ring[::-1])]
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write("[\n" + ",\n".join(json.dumps(c, ensure_ascii=False, separators=(",", ":")) for c in counties) + "\n]\n")
    print(len(ring), "puncte")


if __name__ == "__main__":
    main()
