"""Contururile orașelor marcate pe hartă și ale sectoarelor Bucureștiului.

Sursa: ANCPI, „AU Unități administrative” (CC BY 4.0), https://open-data-ancpi.hub.arcgis.com
Intrarea e lista GeoJSON a unităților cu numele căutate (WGS84, simplificate la 0,0002°).

    python -X utf8 tools/map/build_towns.py limite.json
"""
import json
import math
import re
import sys
import unicodedata
from collections import defaultdict
from pathlib import Path
from statistics import median_high

from build_schools import project

DATA = Path(__file__).resolve().parents[2] / "src/content/romania"
KEEP = 0.0004  # abaterea maximă a conturului, în unitățile hărții (cam 30 m)
CRUMB = 0.00002  # insulițele mai mici nu se văd


def norm(text):
    text = text.upper().replace("Â", "A").replace("Î", "I")
    text = unicodedata.normalize("NFD", text).encode("ascii", "ignore").decode()
    text = " ".join(re.sub(r"[^A-Z0-9]+", " ", text).split())
    return re.sub(r"^(MUNICIPIUL|ORASUL|ORAS|COMUNA) | DE SUS$", "", text)


def simplify(points):
    """Douglas–Peucker"""
    if len(points) < 3:
        return points
    (ax, ay), (bx, by) = points[0], points[-1]
    long = math.hypot(bx - ax, by - ay)
    off = [abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / long if long else math.hypot(x - ax, y - ay) for x, y in points]
    far = max(range(len(points)), key=off.__getitem__)
    if off[far] <= KEEP:
        return [points[0], points[-1]]
    return simplify(points[: far + 1])[:-1] + simplify(points[far:])


def area(ring):
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:]))) / 2


def within(p, ring):
    inside = False
    for (ax, ay), (bx, by) in zip(ring, ring[1:]):
        if (ay > p[1]) != (by > p[1]) and p[0] < (bx - ax) * (p[1] - ay) / (by - ay) + ax:
            inside = not inside
    return inside


def main():
    units = defaultdict(list)
    for unit in json.loads(Path(sys.argv[1]).read_text(encoding="utf-8")):
        shape = unit["geometry"]
        parts = shape["coordinates"] if shape["type"] == "MultiPolygon" else [shape["coordinates"]]
        # Contează doar marginea din afară.
        units[norm(unit["properties"]["name_1"])].append([[project(*c[:2]) for c in part[0]] for part in parts])

    (DATA / "towns").mkdir(exist_ok=True)
    found, missing = 0, []
    for file in sorted((DATA / "schools").glob("*.json")):
        cities = defaultdict(list)
        for row in json.loads(file.read_text(encoding="utf-8")):
            cities[row[2]].append(row)
        towns = {}
        for city, rows in cities.items():
            if len(rows) < 3 or not any("l" in row[3] for row in rows):
                continue
            middle = (median_high(r[4] for r in rows), median_high(r[5] for r in rows))
            unit = next((u for u in units[norm(city)] if any(within(middle, ring) for ring in u)), None)
            if not unit:
                missing.append(f"{file.stem} {city}")
                continue
            rings = [simplify(ring)[:-1] for ring in unit if area(ring) > CRUMB]
            towns[city] = [[round(v, 4) for point in ring for v in point] for ring in rings if len(ring) > 2]
            found += 1
        (DATA / "towns" / file.name).write_text(json.dumps(towns, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8", newline="\n")
    print(found, "contururi; fără contur:", missing)


if __name__ == "__main__":
    main()
