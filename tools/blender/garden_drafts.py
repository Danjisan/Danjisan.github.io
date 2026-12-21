"""
Modele de lucru (schițe) pentru laboratorul de fasole — vezi docs/garden-lab-plan.md.

Rulare, din rădăcina repo-ului:
    blender -b --factory-startup --python tools/blender/garden_drafts.py

Scrie în public/garden/fasole/draft/:
    fasole_parts.glb (piesele plantei crescute nod cu nod; doar ele: adaugă `-- --parts` la comandă)
    garden_pot_glass.glb (ghiveciul)
    cu `-- --stages`, și plantele întregi pe etape (fasole_germ, fasole_sprout, fasole_grow, fasole_flower,
    fasole_mature), pe care site-ul nu le mai folosește

Convenții (aceleași ca pentru modelele finale):
- 1 unitate = 1 m; exportul e Y-up.
- Originea = baza plantei, pe suprafața solului. Planta stă lipită de peretele de sticlă
  (Blender -Y = spre privitor), iar rădăcinile cresc în planul y = 0, între sticlă și pământ.
- Ghiveciul are originea în același punct, deci plantele se pun la (0, 0, 0) în ghiveci.
- Obiecte: `fasole_plant` (cu morph targets `wilt` și `etiolated`), `fasole_roots`,
  `fasole_nodules`; noduri goale `hotspot_*` pentru zoom.
- Materiale cu nume fixe: fasole_leaf, fasole_stem, fasole_cotyledon, fasole_seed, fasole_root,
  fasole_nodule, fasole_flower, fasole_pod; pot_body, pot_glass, soil, soil_stone.
- `etiolated` = tulpina de 2× mai lungă (ca `etiolationStretch` din simulare), mai subțire,
  frunze mici și strânse, vârful îndoit în cârlig.
"""

import math
import os
import random
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from leaf_texture import leaf_images, leaf_uv, outline  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "public", "garden", "fasole", "draft")

# --- Ghiveci --------------------------------------------------------------------------------

# Raza interioară la suprafața solului și la fund; în față ghiveciul e turtit la `POT_FRONT` din rază
POT_R_TOP = 0.074
POT_R_BOTTOM = 0.064
POT_FRONT = 0.5
WALL = 0.005
Y_SOIL_FRONT = 0.0004
Z_BOTTOM_IN = -0.155
Z_RIM = 0.01

# Rădăcinile rămân în interior, sub suprafața solului
ROOT_X_MAX = POT_R_BOTTOM - 0.003
ROOT_Z_MIN = Z_BOTTOM_IN + 0.004
ROOT_Z_MAX = -0.004

CROWN_Z = -0.02
STEM_SEGS = 16

MATERIALS = {
    # Culoarea nervurilor; textura întunecă restul frunzei. Aceeași ca în `plantLook` (labModels.ts).
    "fasole_leaf": ("#5fa544", 0.6, 1.0),
    "fasole_stem": ("#78a64a", 0.7, 1.0),
    "fasole_cotyledon": ("#c9c46a", 0.7, 1.0),
    "fasole_seed": ("#7b2d26", 0.45, 1.0),
    "fasole_root": ("#eadfc4", 0.85, 1.0),
    "fasole_nodule": ("#d9a69a", 0.7, 1.0),
    "fasole_flower": ("#efe6f5", 0.55, 1.0),
    "fasole_pod": ("#6aa343", 0.6, 1.0),
    "pot_body": ("#c07048", 0.85, 1.0),
    "pot_glass": ("#dff3ff", 0.05, 0.15),
    "soil": ("#5b3f2c", 0.95, 1.0),
    "soil_stone": ("#8a7a68", 0.9, 1.0),
}


# --- Utilitare ------------------------------------------------------------------------------

def lerp(a, b, t):
    return a + (b - a) * t


def smoothstep(e0, e1, x):
    t = min(1.0, max(0.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_rgb(h):
    h = h.lstrip("#")
    return [srgb_to_linear(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)]


def orient(yaw, pitch):
    """Rotație: axa locală X → direcția dată de yaw (în jurul Z) și pitch (în sus, pozitiv)."""
    return Matrix.Rotation(yaw, 3, "Z") @ Matrix.Rotation(-pitch, 3, "Y")


def clamp_root(p):
    return Vector((
        min(ROOT_X_MAX, max(-ROOT_X_MAX, p.x)),
        p.y,
        min(ROOT_Z_MAX, max(ROOT_Z_MIN, p.z)),
    ))


# Cât se apleacă frunzele spre geam (Blender -Y), ca din față să li se vadă suprafața, nu muchia
LEAN = math.radians(38)
YOUNG_YAW = math.radians(70)
LEAF_ROWS = 9
LEAF_COLS = {
    "heart": (-1, -0.88, -0.68, -0.4, -0.18, 0, 0.18, 0.4, 0.68, 0.88, 1),
    "leaflet": (-1, -0.75, -0.42, 0, 0.42, 0.75, 1),
}


def leaf_frame(yaw, pitch, lean=LEAN):
    """Ca `orient`, dar cu planul frunzei înclinat spre privitor."""
    return Matrix.Rotation(lean, 3, "X") @ orient(yaw, pitch)


class Builder:
    def __init__(self):
        self.verts = []
        self.uvs = {}
        self.colors = {}
        self.faces = []
        self.mats = []
        self.smooth = []
        self.names = list(MATERIALS)

    def v(self, p, color=None):
        self.verts.append((p[0], p[1], p[2]))
        if color is not None:
            self.colors[len(self.verts) - 1] = color
        return len(self.verts) - 1

    def f(self, idx, mat, smooth=True):
        self.faces.append(tuple(idx))
        self.mats.append(self.names.index(mat))
        self.smooth.append(smooth)

    def box(self, lo, hi, mat):
        x0, y0, z0 = lo
        x1, y1, z1 = hi
        c = [self.v(p) for p in (
            (x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0),
            (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1),
        )]
        for q in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6), (3, 0, 4, 7), (1, 2, 6, 5)):
            self.f([c[i] for i in q], mat, smooth=False)

    def tube(self, pts, radii, mat, sides=6, cap_end=True):
        n = len(pts)
        tangents = []
        for i in range(n):
            a = pts[max(0, i - 1)]
            b = pts[min(n - 1, i + 1)]
            t = b - a
            tangents.append(t.normalized() if t.length > 1e-9 else Vector((0, 0, 1)))
        ref = Vector((0, 0, 1)) if abs(tangents[0].z) < 0.9 else Vector((1, 0, 0))
        normal = tangents[0].cross(ref).normalized()
        rings = []
        for i in range(n):
            if i > 0:
                axis = tangents[i - 1].cross(tangents[i])
                if axis.length > 1e-9:
                    angle = tangents[i - 1].angle(tangents[i])
                    normal = Matrix.Rotation(angle, 3, axis.normalized()) @ normal
            binormal = tangents[i].cross(normal)
            ring = []
            for k in range(sides):
                a = 2 * math.pi * k / sides
                ring.append(self.v(pts[i] + (normal * math.cos(a) + binormal * math.sin(a)) * radii[i]))
            rings.append(ring)
        for i in range(n - 1):
            for k in range(sides):
                k2 = (k + 1) % sides
                self.f([rings[i][k], rings[i][k2], rings[i + 1][k2], rings[i + 1][k]], mat)
        if cap_end:
            tip = self.v(pts[-1] + tangents[-1] * radii[-1] * 0.6)
            for k in range(sides):
                self.f([rings[-1][k], rings[-1][(k + 1) % sides], tip], mat)

    def ellipsoid(self, center, radii, mat, rot=None, u=8, v=6):
        rot = rot or Matrix.Identity(3)
        top = self.v(center + rot @ Vector((0, 0, radii[2])))
        rings = []
        for i in range(1, v):
            phi = math.pi * i / v
            ring = []
            for k in range(u):
                th = 2 * math.pi * k / u
                local = Vector((
                    radii[0] * math.sin(phi) * math.cos(th),
                    radii[1] * math.sin(phi) * math.sin(th),
                    radii[2] * math.cos(phi),
                ))
                ring.append(self.v(center + rot @ local))
            rings.append(ring)
        bottom = self.v(center + rot @ Vector((0, 0, -radii[2])))
        for k in range(u):
            k2 = (k + 1) % u
            self.f([top, rings[0][k], rings[0][k2]], mat)
            for i in range(len(rings) - 1):
                self.f([rings[i][k], rings[i + 1][k], rings[i + 1][k2], rings[i][k2]], mat)
            self.f([bottom, rings[-1][k2], rings[-1][k]], mat)

    def leaf(self, base, yaw, pitch, length, width, mat, heart=False, fold=0.2, curl=0.12, segs=6):
        """Frunză plată cu nervura pe axa X locală; întoarce centrul ei."""
        m = orient(yaw, pitch)
        rows = []
        for i in range(segs):
            t = i / segs
            if heart:
                w = 0.5 * width * math.sin(math.pi * (0.12 + 0.88 * t)) ** 0.8
            else:
                w = 0.5 * width * max(0.06, math.sin(math.pi * t ** 0.75))
            row = []
            for s in (-1, -0.5, 0, 0.5, 1):
                y = s * w
                z = fold * abs(y) - curl * length * t * t
                row.append(self.v(base + m @ Vector((t * length, y, z))))
            rows.append(row)
        tip = self.v(base + m @ Vector((length, 0, -curl * length)))
        for i in range(segs - 1):
            for k in range(4):
                self.f([rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]], mat)
        for k in range(4):
            self.f([rows[-1][k], rows[-1][k + 1], tip], mat)
        return base + m @ Vector((0.5 * length, 0, -0.25 * curl * length))

    def blade(self, base, frame, length, shape, fold=0.25, curl=0.12, wide=(1.0, 1.0), wave=0.0):
        """Frunză cu contur real și UV; `frame`: X = nervura, Z = fața de sus. Întoarce centrul ei.

        `wide` = lățimea celor două jumătăți (foliolele laterale sunt asimetrice), `fold` = îndoirea pe nervură.
        """
        phi = math.atan(fold)

        def point(t, v):
            x, y = outline(shape, t, v)
            across = abs(y) * wide[0 if v < 0 else 1]
            z = across * math.sin(phi) - 0.35 * across * across - curl * max(0.0, x) ** 2
            z += wave * v * v * math.sin(9 * t + (0.8 if v < 0 else 2.4)) * (1 - t)
            i = self.v(base + frame @ (Vector((x, math.copysign(across * math.cos(phi), v), z)) * length))
            self.uvs[i] = leaf_uv(shape, x, y)
            return i

        cols = LEAF_COLS[shape]
        rows = [[point((i / LEAF_ROWS) ** 1.2, v) for v in cols] for i in range(LEAF_ROWS)]
        tip = point(1.0, 0.0)
        for i in range(LEAF_ROWS - 1):
            for k in range(len(cols) - 1):
                self.f([rows[i][k], rows[i + 1][k], rows[i + 1][k + 1], rows[i][k + 1]], "fasole_leaf")
        for k in range(len(cols) - 1):
            self.f([rows[-1][k], tip, rows[-1][k + 1]], "fasole_leaf")
        return base + frame @ Vector((0.5 * length, 0, -0.25 * curl * length))

    def cotyledon(self, base, frame, length, shrivel=0.0, stalk=True):
        """Jumătate de sămânță prinsă de un capăt: spate bombat, față plată (sus), ușor arcuită ca un bob."""
        rings, sides = 9, 10
        loops = []
        for i in range(rings):
            t = i / (rings - 1)
            body = max(0.0, 1 - abs(2 * t - 1) ** 2.6) ** 0.5
            r = max(0.07 if i == 0 else 0.02, body)
            wrinkle = 1 - shrivel * (0.35 + 0.15 * (i % 2))
            center = Vector((0.12 + t, 0.16 * math.sin(math.pi * t), -(0.12 + 0.5 * shrivel) * t * t))
            loop = []
            for k in range(sides):
                a = 2 * math.pi * k / sides
                z = math.sin(a) * (0.07 if math.sin(a) > 0 else 0.24)
                loop.append(self.v(base + frame @ ((center + Vector((0, 0.27 * math.cos(a) * r * wrinkle, z * r * wrinkle))) * length)))
            loops.append(loop)
        for i in range(rings - 1):
            for k in range(sides):
                k2 = (k + 1) % sides
                self.f([loops[i][k], loops[i][k2], loops[i + 1][k2], loops[i + 1][k]], "fasole_cotyledon")
        self.f(loops[0][::-1], "fasole_cotyledon")
        self.f(loops[-1], "fasole_cotyledon")
        if stalk:
            self.tube([base, base + frame @ Vector((0.14 * length, 0, -0.03 * length))], [0.0011, 0.001], "fasole_stem", sides=6, cap_end=False)
        return base + frame @ Vector((0.6 * length, 0, 0))


# --- Planta ---------------------------------------------------------------------------------

STAGES = {
    "fasole_sprout": dict(
        height=0.10, stem_r=0.0021, cotyledons=1.0,
        unifoliate=dict(z=0.088, length=0.052, petiole=0.016),
        trifoliates=[], top=None, racemes=[], pods=[],
        roots=dict(depth=0.10, laterals=6, sub=0), nodules=4,
    ),
    "fasole_grow": dict(
        height=0.25, stem_r=0.0028, cotyledons=0.55,
        unifoliate=dict(z=0.085, length=0.06, petiole=0.024),
        trifoliates=[(0.13, 0.065, 0.07), (0.175, 0.07, 0.075), (0.215, 0.06, 0.065)],
        top=(0.245, 0.025), racemes=[], pods=[],
        roots=dict(depth=0.145, laterals=10, sub=2), nodules=14,
    ),
    "fasole_flower": dict(
        height=0.38, stem_r=0.0032, cotyledons=0.0,
        unifoliate=dict(z=0.085, length=0.06, petiole=0.024),
        trifoliates=[(0.13, 0.07, 0.075), (0.17, 0.075, 0.08), (0.21, 0.075, 0.08),
                     (0.25, 0.07, 0.078), (0.29, 0.065, 0.072), (0.33, 0.055, 0.062)],
        top=(0.37, 0.03), racemes=[2, 3, 4], pods=[],
        roots=dict(depth=0.15, laterals=12, sub=3), nodules=22,
    ),
    "fasole_mature": dict(
        height=0.45, stem_r=0.0034, cotyledons=0.0,
        unifoliate=dict(z=0.085, length=0.06, petiole=0.024),
        trifoliates=[(0.13, 0.07, 0.075), (0.17, 0.075, 0.08), (0.21, 0.078, 0.082), (0.25, 0.075, 0.08),
                     (0.29, 0.072, 0.078), (0.33, 0.068, 0.074), (0.37, 0.06, 0.066), (0.41, 0.05, 0.056)],
        top=(0.44, 0.03), racemes=[6], pods=[2, 3, 4, 5],
        roots=dict(depth=0.15, laterals=12, sub=3), nodules=26,
    ),
}


def plan_plant(cfg, rng):
    """Toate valorile aleatoare, trase o singură dată, ca variantele să aibă aceeași structură."""
    return dict(
        tri_yaw=[(k % 2) * math.pi + rng.uniform(-0.6, 0.6) for k in range(len(cfg["trifoliates"]))],
        uni_yaw=rng.uniform(-0.3, 0.3),
        pods=[[(rng.uniform(-0.5, 0.5), rng.uniform(0.085, 0.11), rng.uniform(0.01, 0.03)) for _ in range(2)]
              for _ in cfg["pods"]],
        flowers=[[rng.uniform(-0.6, 0.6) for _ in range(3)] for _ in cfg["racemes"]],
    )


def stem_points(cfg, wilt, etiol):
    length = (cfg["height"] - CROWN_Z) * (1 + etiol)
    ds = length / STEM_SEGS
    pos = Vector((0, 0, CROWN_Z))
    pts = [pos.copy()]
    sway = 0.09 * (1 - 0.6 * etiol)
    for i in range(STEM_SEGS):
        s = (i + 0.5) / STEM_SEGS
        bend = (wilt * math.radians(75) * smoothstep(0.5, 1.0, s)
                + etiol * math.radians(150) * smoothstep(0.86, 1.0, s))
        # Ușor șerpuită: o tulpină perfect dreaptă pare un băț
        bend += sway * math.sin(2.4 * math.pi * s) * smoothstep(0.1, 0.3, s)
        pos = pos + Vector((math.sin(bend), 0, math.cos(bend))) * ds
        pts.append(pos.copy())
    return pts


def point_at(pts, cfg, z):
    """Punctul de pe tulpină care, la planta normală, ar fi la înălțimea `z`."""
    s = (z - CROWN_Z) / (cfg["height"] - CROWN_Z)
    x = min(STEM_SEGS - 1e-6, max(0.0, s * STEM_SEGS))
    i = int(x)
    return pts[i].lerp(pts[i + 1], x - i)


def petiole_and_leaflets(b, node, yaw, petiole, length, wilt, etiol, hotspots=None, key=None, young=False):
    size = 1 - 0.55 * etiol
    petiole *= 1 + 0.2 * etiol
    p_pitch = math.radians(lerp(lerp(38, -25, wilt), 70, etiol))
    l_pitch = math.radians(lerp(lerp(62 if young else -8, -70, wilt), 55, etiol))
    fold = lerp(0.9 if young else 0.22, 1.1, wilt) + 0.6 * etiol
    curl = lerp(0.14, 0.4, wilt)
    # Frunza tânără stă aproape verticală, cu fața de sus spre privitor (vezi YOUNG_YAW)
    lean = 0 if young else LEAN * (1 - 0.5 * wilt)
    m = orient(yaw, p_pitch)
    pts = [node + m @ Vector((petiole * t, 0, 0.15 * petiole * math.sin(math.pi * t))) for t in (0, 0.25, 0.5, 0.75, 1)]
    b.tube(pts, [0.0014, 0.0012, 0.0011, 0.001, 0.0009], "fasole_stem", sides=5, cap_end=False)
    fork = pts[-1]
    # Foliola din mijloc stă pe o codiță mai lungă, cele laterale pornesc direct din nod
    frame = leaf_frame(yaw, l_pitch, lean)
    tip = fork + frame @ Vector((0.27 * length * size, 0, 0))
    b.tube([fork, tip], [0.0009, 0.0007], "fasole_stem", sides=5, cap_end=False)
    center = b.blade(tip, frame, length * size, "leaflet", fold=fold, curl=curl, wide=(1.05, 1.05), wave=0.02)
    for side in (-1, 1):
        spread = math.radians(lerp(35 if young else 78, 50, wilt))
        side_frame = leaf_frame(yaw + side * spread, l_pitch - math.radians(4), lean)
        start = fork + side_frame @ Vector((0.05 * length * size, 0, 0))
        b.tube([fork, start], [0.0009, 0.0008], "fasole_stem", sides=5, cap_end=False)
        # Jumătatea dinspre codița frunzei e mai lată
        wide = (0.8, 1.2) if side > 0 else (1.2, 0.8)
        b.blade(start, side_frame, 0.9 * length * size, "leaflet", fold=fold, curl=curl, wide=wide, wave=0.02)
    if hotspots is not None and key:
        hotspots.setdefault(key, center)


def flower(b, p, yaw, size=0.009):
    b.ellipsoid(p, (size * 0.5, size * 0.25, size * 0.3), "fasole_flower", rot=orient(yaw, -0.3), u=6, v=4)
    b.leaf(p + Vector((0, 0, size * 0.15)), yaw + math.pi, math.radians(65), size, size * 1.1,
           "fasole_flower", heart=True, fold=0.1, curl=0.0, segs=4)


def build_plant(cfg, plan, wilt, etiol, hotspots=None):
    b = Builder()
    pts = stem_points(cfg, wilt, etiol)
    r0 = cfg["stem_r"] * (1 - 0.35 * etiol)
    radii = [r0 * lerp(1.0, 0.4, i / STEM_SEGS) for i in range(len(pts))]
    b.tube(pts, radii, "fasole_stem", sides=8)
    if not cfg["top"]:
        # Mugurele: prima frunză trifoliată, încă împăturită
        petiole_and_leaflets(b, pts[-1], YOUNG_YAW, 0.003, 0.014, wilt, etiol, young=True)
    if hotspots is not None:
        hotspots["hotspot_stem"] = point_at(pts, cfg, 0.35 * cfg["height"])

    cot = cfg["cotyledons"]
    if cot > 0:
        node = point_at(pts, cfg, 0.055)
        # Decusate față de prima pereche de frunze, dar rotite puțin, ca să se vadă amândouă din față
        for side in (-1, 1):
            yaw = math.radians(-50 if side == -1 else 130)
            pitch = math.radians(lerp(lerp(30 - 55 * (1 - cot), -50, wilt), 65, etiol))
            c = b.cotyledon(node, orient(yaw, pitch), 0.021 * lerp(0.6, 1, cot), shrivel=1 - cot)
            if hotspots is not None and side == -1:
                hotspots["hotspot_seed"] = c

    uni = cfg["unifoliate"]
    node = point_at(pts, cfg, uni["z"])
    size = 1 - 0.55 * etiol
    pitch = math.radians(lerp(lerp(4, -70, wilt), 60, etiol))
    for k, yaw in enumerate((plan["uni_yaw"], plan["uni_yaw"] + math.pi)):
        m = orient(yaw, math.radians(lerp(30, -20, wilt)))
        p_tip = node + m @ Vector((uni["petiole"] * (1 + 0.2 * etiol), 0, 0))
        b.tube([node, node.lerp(p_tip, 0.5), p_tip], [0.001, 0.0009, 0.0008], "fasole_stem", sides=5, cap_end=False)
        center = b.blade(p_tip, leaf_frame(yaw, pitch, LEAN * (1 - 0.5 * wilt)), uni["length"] * size, "heart",
                         fold=lerp(0.25, 1.0, wilt) + 0.6 * etiol, curl=lerp(0.16, 0.45, wilt), wave=0.03)
        if hotspots is not None and k == 0 and not cfg["trifoliates"]:
            hotspots["hotspot_leaf"] = center

    for k, (z, petiole, length) in enumerate(cfg["trifoliates"]):
        petiole_and_leaflets(b, point_at(pts, cfg, z), plan["tri_yaw"][k], petiole, length, wilt, etiol,
                             hotspots, "hotspot_leaf" if k == 1 else None)

    if cfg["top"]:
        z, length = cfg["top"]
        petiole_and_leaflets(b, point_at(pts, cfg, z), YOUNG_YAW, 0.01, length, wilt, etiol, young=True)

    for r, k in enumerate(cfg["racemes"]):
        z = cfg["trifoliates"][k][0]
        node = point_at(pts, cfg, z)
        yaw = plan["tri_yaw"][k] + math.pi * 0.8
        m = orient(yaw, math.radians(30))
        end = node + m @ Vector((0.03, 0, 0))
        b.tube([node, node.lerp(end, 0.5), end], [0.0008, 0.0007, 0.0006], "fasole_stem", sides=4, cap_end=False)
        for j, dyaw in enumerate(plan["flowers"][r]):
            p = end + m @ Vector((-0.004 * j, 0, 0.004 * (j % 2)))
            flower(b, p, yaw + dyaw)
            if hotspots is not None and r == 0 and j == 0:
                hotspots["hotspot_flower"] = p

    for r, k in enumerate(cfg["pods"]):
        z = cfg["trifoliates"][k][0]
        node = point_at(pts, cfg, z)
        for j, (dyaw, length, curve) in enumerate(plan["pods"][r]):
            yaw = plan["tri_yaw"][k] + math.pi + dyaw
            out = Vector((math.cos(yaw), math.sin(yaw), 0))
            start = node + out * 0.012 + Vector((0, 0, -0.004))
            pod_pts = [node]
            for i in range(10):
                t = i / 9
                pod_pts.append(start + out * (0.01 * t + curve * t * t) + Vector((0, 0, -length * t)))
            pod_r = [0.0012, 0.0015, 0.0028, 0.0045, 0.0048, 0.0042, 0.0048, 0.0042, 0.0045, 0.003, 0.0007]
            b.tube(pod_pts, pod_r, "fasole_pod", sides=5)
            if hotspots is not None and r == 0 and j == 0:
                hotspots["hotspot_pod"] = pod_pts[5]
    return b


def plan_roots(cfg, rng):
    depth = cfg["depth"]
    n = 10
    x = 0.0
    tap = []
    for i in range(n + 1):
        t = i / n
        if i > 0:
            x = max(-0.01, min(0.01, x + rng.uniform(-0.003, 0.003)))
        tap.append(Vector((x, 0, lerp(CROWN_Z, -depth, t))))
    laterals = []
    for j in range(cfg["laterals"]):
        t = 0.08 + 0.75 * j / max(1, cfg["laterals"]) + rng.uniform(-0.03, 0.03)
        i = min(n - 1, int(t * n))
        start = tap[i].lerp(tap[i + 1], t * n - i)
        side = 1 if j % 2 == 0 else -1
        angle = math.radians(rng.uniform(20, 45) + 25 * t)
        length = rng.uniform(0.35, 0.6) * 0.09 * (1 - 0.45 * t) * (depth / 0.15) ** 0.5
        pts = [start]
        for s in range(1, 6):
            a = angle + math.radians(18) * s / 5
            step = length / 5
            p = pts[-1] + Vector((side * math.cos(a) * step, 0, -math.sin(a) * step))
            pts.append(clamp_root(p))
        subs = []
        for _ in range(cfg["sub"]):
            si = rng.randint(1, 3)
            sa = math.radians(rng.uniform(50, 80))
            sl = rng.uniform(0.008, 0.02)
            sp = pts[si]
            subs.append([sp, clamp_root(sp + Vector((side * math.cos(sa) * sl * 0.5, 0, -math.sin(sa) * sl * 0.5))),
                         clamp_root(sp + Vector((side * math.cos(sa) * sl, 0, -math.sin(sa) * sl)))])
        laterals.append((pts, subs))
    return tap, laterals


def build_roots(tap, laterals):
    b = Builder()
    b.tube(tap, [lerp(0.0013, 0.0004, i / (len(tap) - 1)) for i in range(len(tap))], "fasole_root", sides=5)
    for pts, subs in laterals:
        b.tube(pts, [lerp(0.0008, 0.00025, i / (len(pts) - 1)) for i in range(len(pts))], "fasole_root", sides=4)
        for sp in subs:
            b.tube(sp, [0.0005, 0.00035, 0.0002], "fasole_root", sides=4)
    return b


def build_nodules(laterals, count, rng, hotspots):
    b = Builder()
    upper = laterals[:max(1, int(len(laterals) * 0.7))]
    for i in range(count):
        pts, _ = upper[rng.randrange(len(upper))]
        t = rng.uniform(0.1, 0.7) * (len(pts) - 1)
        k = int(t)
        p = pts[k].lerp(pts[k + 1], t - k) + Vector((0, -0.0006, 0))
        r = rng.uniform(0.0012, 0.0022)
        b.ellipsoid(p, (r, r * 0.8, r * 0.9), "fasole_nodule", u=6, v=4)
        if i == 0:
            hotspots["hotspot_nodule"] = p
    return b


# --- Blender: scenă, materiale, export ------------------------------------------------------

def add_leaf_texture(m, bsdf, rgb):
    """Culoare × textură (glTF: baseColorFactor × baseColorTexture) + normal map."""
    color, normal = leaf_images()
    nodes, links = m.node_tree.nodes, m.node_tree.links
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = color
    mix = nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 1.0
    a, b = [i for i in mix.inputs if i.type == "RGBA"]
    b.default_value = (*rgb, 1.0)
    links.new(tex.outputs["Color"], a)
    links.new(next(o for o in mix.outputs if o.type == "RGBA"), bsdf.inputs["Base Color"])
    ntex = nodes.new("ShaderNodeTexImage")
    ntex.image = normal
    nmap = nodes.new("ShaderNodeNormalMap")
    links.new(ntex.outputs["Color"], nmap.inputs["Color"])
    links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats = {}
    for name, (color, rough, alpha) in MATERIALS.items():
        m = bpy.data.materials.new(name)
        if m.node_tree is None:
            m.use_nodes = True
        bsdf = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if bsdf is None:
            bsdf = m.node_tree.nodes.new("ShaderNodeBsdfPrincipled")
            out = next(n for n in m.node_tree.nodes if n.type == "OUTPUT_MATERIAL")
            m.node_tree.links.new(bsdf.outputs[0], out.inputs[0])
        rgb = hex_rgb(color)
        bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
        bsdf.inputs["Roughness"].default_value = rough
        if name == "fasole_leaf":
            add_leaf_texture(m, bsdf, rgb)
        m.diffuse_color = (*rgb, alpha)
        m.use_backface_culling = False
        if alpha < 1:
            bsdf.inputs["Alpha"].default_value = alpha
            for attr, value in (("surface_render_method", "BLENDED"), ("blend_method", "BLEND")):
                try:
                    setattr(m, attr, value)
                except (AttributeError, TypeError):
                    pass
        mats[name] = m
    return mats


def make_object(name, b, mats, shape_keys=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata(b.verts, [], b.faces)
    for n in b.names:
        me.materials.append(mats[n])
    me.polygons.foreach_set("material_index", b.mats)
    me.polygons.foreach_set("use_smooth", b.smooth)
    if b.uvs:
        layer = me.uv_layers.new(name="UVMap")
        for loop in me.loops:
            layer.data[loop.index].uv = b.uvs.get(loop.vertex_index, (0.0, 0.0))
    if b.colors:
        layer = me.color_attributes.new(name="Color", type="FLOAT_COLOR", domain="POINT")
        for i in range(len(b.verts)):
            layer.data[i].color = (*b.colors.get(i, (1.0, 1.0, 1.0)), 1.0)
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if shape_keys:
        ob.shape_key_add(name="Basis", from_mix=False)
        for key_name, verts in shape_keys.items():
            assert len(verts) == len(b.verts), f"{name}/{key_name}: structură diferită"
            key = ob.shape_key_add(name=key_name, from_mix=False)
            key.data.foreach_set("co", [c for v in verts for c in v])
            # Blender 5 pornește cheile noi la 1; exportul ar salva planta deja deformată.
            key.value = 0.0
    return ob


def add_hotspots(hotspots):
    for name, p in hotspots.items():
        e = bpy.data.objects.new(name, None)
        e.empty_display_size = 0.005
        e.location = p
        bpy.context.scene.collection.objects.link(e)


def export(name):
    path = os.path.join(OUT, name + ".glb")
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_yup=True,
        export_apply=False,
        export_morph=True,
        export_vertex_color="ACTIVE",
        export_image_format="JPEG",
        export_image_quality=82,
        export_cameras=False,
        export_lights=False,
    )
    tris = sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == "MESH" for p in o.data.polygons)
    print(f"[garden_drafts] {name}.glb  {tris} triunghiuri  {os.path.getsize(path) // 1024} KB")


def make_pot():
    """Ghiveci rotund, tăiat ca într-o ilustrație: în spate lut și pământ, în față un geam bombat.

    Pământul e secționat în planul rădăcinilor (y = 0). În față ghiveciul e turtit (`POT_FRONT`),
    ca între geam și secțiune să rămână puțin gol.
    """
    mats = reset_scene()
    rng = random.Random(7)
    window = math.radians(14)  # cât urcă lutul pe lângă geam, pe fiecare parte

    def at(r, a, z):
        y = r * math.sin(a)
        return (r * math.cos(a), y * POT_FRONT if y < 0 else y, z)

    def radius(z):
        return lerp(POT_R_BOTTOM, POT_R_TOP, (z - Z_BOTTOM_IN) / -Z_BOTTOM_IN)

    def loft(b, profile, a0, a1, n, mat):
        """Suprafață de rotație din perechi (rază, z); fiecare fâșie are vârfurile ei, ca muchiile să rămână clare."""
        for (r0, z0), (r1, z1) in zip(profile, profile[1:]):
            rows = [[b.v(at(r, lerp(a0, a1, i / n), z)) for i in range(n + 1)] for r, z in ((r0, z0), (r1, z1))]
            for i in range(n):
                b.f([rows[0][i], rows[0][i + 1], rows[1][i + 1], rows[1][i]], mat)

    full = (-math.pi, math.pi, 56)
    bottom = Z_BOTTOM_IN - WALL
    b = Builder()
    back = (-window, math.pi + window, 34)
    loft(b, [(radius(bottom) + WALL, bottom), (radius(Z_RIM) + WALL, Z_RIM)], *back, "pot_body")
    loft(b, [(radius(Z_RIM), Z_RIM), (radius(Z_BOTTOM_IN), Z_BOTTOM_IN)], *back, "pot_body")
    for a in (-window, math.pi + window):
        b.f([b.v(at(r, a, z)) for r, z in (
            (radius(bottom) + WALL, bottom), (radius(Z_RIM) + WALL, Z_RIM), (radius(Z_RIM), Z_RIM), (radius(Z_BOTTOM_IN), Z_BOTTOM_IN),
        )], "pot_body", smooth=False)
    # Fundul, buza de sus și farfuria sunt întregi, de jur împrejur
    loft(b, [(0.0, Z_BOTTOM_IN), (radius(Z_BOTTOM_IN) + WALL, Z_BOTTOM_IN), (radius(bottom) + WALL, bottom)], *full, "pot_body")
    lip = radius(Z_RIM)
    loft(b, [(lip + WALL, -0.0015), (lip + 0.0095, -0.0005), (lip + 0.011, 0.004), (lip + 0.0105, Z_RIM), (lip + 0.0085, Z_RIM + 0.002),
             (lip + 0.0015, Z_RIM + 0.002), (lip, Z_RIM), (lip, 0.003)], *full, "pot_body")
    foot = radius(bottom) + WALL
    loft(b, [(foot, bottom + 0.004), (foot + 0.009, bottom + 0.005), (foot + 0.013, bottom + 0.011), (foot + 0.016, bottom + 0.011),
             (foot + 0.011, bottom)], *full, "pot_body")
    make_object("pot_body", b, mats)

    g = Builder()
    loft(g, [(radius(Z_BOTTOM_IN) + WALL * 0.6, Z_BOTTOM_IN), (radius(0.0) + WALL * 0.6, 0.0)], -math.pi + window, -window, 28, "pot_glass")
    make_object("pot_glass", g, mats)

    s = Builder()
    y0 = Y_SOIL_FRONT
    s.f([s.v((x * radius(z), y0, z)) for x, z in ((-1, Z_BOTTOM_IN), (1, Z_BOTTOM_IN), (1, 0.0), (-1, 0.0))], "soil", smooth=False)
    # Suprafața pământului acoperă tot ghiveciul, cu mici denivelări; la perete și la secțiune rămâne la nivel.
    # Partea din față e doar o coajă: din față o ascunde buza, iar de sus ghiveciul arată plin.
    rings, n = 6, 44
    grid = []
    for j in range(rings + 1):
        row = []
        for i in range(n + 1):
            a = 2 * math.pi * i / n
            z = 0.0 if j in (0, rings) or i % (n // 2) == 0 else rng.uniform(0.0004, 0.003)
            row.append(s.v(at(POT_R_TOP * j / rings, a, z)))
        grid.append(row)
    for j in range(rings):
        for i in range(n):
            s.f([grid[j][i], grid[j + 1][i], grid[j + 1][i + 1], grid[j][i + 1]], "soil", smooth=False)
    make_object("soil", s, mats)

    st = Builder()
    for _ in range(18):
        r = rng.uniform(0.0015, 0.0035)
        z = rng.uniform(Z_BOTTOM_IN + 0.006, -0.008)
        side = radius(z) - 0.006
        c = Vector((rng.uniform(-side, side), Y_SOIL_FRONT + 0.0004, z))
        st.ellipsoid(c, (r, 0.0011, r * 0.7), "soil_stone", rot=Matrix.Rotation(rng.uniform(0, math.pi), 3, "Y"), u=6, v=4)
    make_object("soil_stones", st, mats)

    add_hotspots({"probe_soil": Vector((0.045, 0.02, 0.0))})
    export("garden_pot_glass")


def make_germ():
    mats = reset_scene()
    b = Builder()
    seed = Vector((0, 0, -0.026))
    b.ellipsoid(seed, (0.0095, 0.0032, 0.006), "fasole_seed", rot=Matrix.Rotation(math.radians(10), 3, "Y"), u=10, v=7)
    hook = [Vector(p) for p in ((-0.003, 0, -0.021), (-0.004, 0, -0.013), (-0.002, 0, -0.008), (0.002, 0, -0.007), (0.004, 0, -0.010))]
    b.tube(hook, [0.0013, 0.0012, 0.0012, 0.0011, 0.0009], "fasole_stem", sides=6)
    make_object("fasole_plant", b, mats)

    r = Builder()
    radicle = [Vector(p) for p in ((0.004, 0, -0.031), (0.005, 0, -0.04), (0.0055, 0, -0.05), (0.006, 0, -0.06), (0.006, 0, -0.068))]
    r.tube(radicle, [0.0011, 0.001, 0.0008, 0.0006, 0.0004], "fasole_root", sides=5)
    for k, z in enumerate((-0.045, -0.052, -0.058)):
        side = 1 if k % 2 == 0 else -1
        p0 = Vector((0.0052, 0, z))
        r.tube([p0, p0 + Vector((side * 0.003, 0, -0.002)), p0 + Vector((side * 0.0055, 0, -0.0045))],
               [0.0004, 0.0003, 0.0002], "fasole_root", sides=4)
    make_object("fasole_roots", r, mats)

    add_hotspots({"hotspot_seed": seed, "hotspot_root_tip": radicle[-1]})
    export("fasole_germ")


def make_stage(name, cfg, seed):
    mats = reset_scene()
    plan = plan_plant(cfg, random.Random(seed))
    hotspots = {}
    base = build_plant(cfg, plan, 0, 0, hotspots)
    wilt = build_plant(cfg, plan, 1, 0)
    etiol = build_plant(cfg, plan, 0, 1)
    make_object("fasole_plant", base, mats, {"wilt": wilt.verts, "etiolated": etiol.verts})

    rng = random.Random(seed + 100)
    tap, laterals = plan_roots(cfg["roots"], rng)
    hotspots["hotspot_root_tip"] = tap[-1]
    make_object("fasole_roots", build_roots(tap, laterals), mats)
    make_object("fasole_nodules", build_nodules(laterals, cfg["nodules"], rng, hotspots), mats)

    add_hotspots(hotspots)
    export(name)


def petal(b, base, yaw, roll, pitch, bend, length, width, cup, tints, notch=0.0, ruffle=0.0, claw=0.06):
    """Petală pornită din `base`; `bend` o curbează pe lungime, `cup` îi ridică marginile, `notch` îi crestează vârful,
    `ruffle` îi ondulează marginea. `tints`: culorile de la bază, din mijloc și de pe margine."""
    rows, cols = 11, 12
    m = Matrix.Rotation(yaw, 3, "Z") @ Matrix.Rotation(roll, 3, "X")
    inner, middle, edge = (Vector(hex_rgb(c)) for c in tints)
    spine = [(0.0, 0.0, pitch)]
    for i in range(rows):
        x, z, _ = spine[-1]
        angle = pitch + bend * (i + 1) / rows
        spine.append((x + length / rows * math.cos(angle), z + length / rows * math.sin(angle), angle))
    grid = []
    for i, (x, z, angle) in enumerate(spine):
        t = i / rows
        half = width * (claw + (1 - claw) * smoothstep(0.0, 0.62, t)) * math.sqrt(max(0.0, 1 - (max(0.0, t - 0.55) / 0.46) ** 2.4))
        row = []
        for j in range(cols + 1):
            u = 2 * j / cols - 1
            turn = cup * abs(u) * 0.6
            side = half * u * math.cos(turn)
            lift = half * abs(u) * math.sin(turn) + ruffle * width * t * t * abs(u) * math.sin(7.5 * u + 1.2)
            back = notch * length * math.exp(-(u / 0.3) ** 2) * t ** 5
            p = Vector((x - lift * math.sin(angle) - back * math.cos(angle), side, z + lift * math.cos(angle) - back * math.sin(angle)))
            rim = max(smoothstep(0.45, 1.0, t), 0.75 * smoothstep(0.35, 1.0, abs(u)) * smoothstep(0.15, 0.5, t))
            tint = inner.lerp(middle, smoothstep(0.08, 0.42, t)).lerp(edge, rim)
            # Vinișoare: dungi puțin mai închise, din bază spre margine
            tint *= 1 - 0.13 * (j % 2) * smoothstep(0.1, 0.35, t) * (1 - smoothstep(0.75, 1.0, t))
            row.append(b.v(base + m @ p, tint))
        grid.append(row)
    for i in range(rows):
        for j in range(cols):
            b.f([grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]], "fasole_flower")


STANDARD_TINTS = ("#fbf3cf", "#efb6e4", "#d67fd0")
WING_TINTS = ("#f6dcf0", "#c866cf", "#9a45bd")
KEEL_TINT = "#fbe9f3"


def bean_flower(opened, wither):
    """Floarea de fasole, privind spre +X: steagul (petala mare, răsfrântă), două aripi rotunde și luntrița răsucită
    în melc dintre ele. Culorile stau pe vârfuri; caliciul verde îl desenează webul: o piesă are un singur material."""
    b = Builder()
    shrink = 1 - 0.35 * wither
    base = Vector((0.0, 0.0, 0.0))
    # În mugure steagul le învelește pe toate, ca un acoperiș
    petal(b, base, 0.0, 0.0, math.radians(lerp(42, 34, opened) - 22 * wither), math.radians(lerp(-72, 84, opened) - 45 * wither),
          lerp(0.92, 1.0, opened) * shrink, lerp(0.36, 0.6, opened) * shrink, lerp(-2.3, -0.45, opened), STANDARD_TINTS,
          notch=0.13 * opened, ruffle=0.09 * opened)
    for side in (-1, 1):
        petal(b, base + Vector((0.1, 0.04 * side, 0.02)), math.radians(lerp(3, 30, opened)) * side, math.radians(lerp(80, 38, opened)) * side,
              math.radians(lerp(4, 10, opened)), math.radians(lerp(6, -42, opened)), lerp(0.66, 0.82, opened) * shrink,
              lerp(0.13, 0.34, opened) * shrink, lerp(0.5, 0.75, opened), WING_TINTS, ruffle=0.07 * opened)
    # Luntrița: un tub care se răsucește în melc, semnul florilor de fasole
    pts, radii = [], []
    for i in range(19):
        t = i / 18
        if t < 0.4:
            p = Vector((0.08 + 0.85 * t, 0.0, 0.02 + 0.1 * t))
        else:
            k = (t - 0.4) / 0.6
            a = -math.pi / 2 + 2 * math.pi * 1.15 * k
            r = 0.115 * (1 - 0.45 * k) * lerp(0.4, 1.0, opened)
            p = Vector((0.42 + r * math.cos(a), 0.05 * k, 0.06 + r * math.sin(a) + 0.115 * lerp(0.4, 1.0, opened)))
        pts.append(p * shrink)
        radii.append(0.06 * smoothstep(-0.25, 0.25, t) * (1 - 0.6 * t) * shrink)
    first = len(b.verts)
    b.tube(pts, radii, "fasole_flower", sides=7)
    for v in range(first, len(b.verts)):
        b.colors[v] = Vector(hex_rgb(KEEL_TINT))
    return b


def bean_pod(fill):
    """Păstaie de lungime 1, în lungul lui +X, ușor arcuită, cu cioc; `fill` umflă locurile celor șase boabe."""
    b = Builder()
    rings, sides, seeds = 34, 10, 6
    rows = []
    for i in range(rings + 1):
        t = i / rings
        body = smoothstep(0.0, 0.1, t) * (1 - smoothstep(0.86, 0.97, t))
        s = (t - 0.1) / 0.78 * seeds
        bump = math.sin(math.pi * (s % 1.0)) ** 2 if 0 < s < seeds else 0.0
        half_h = 0.008 + 0.046 * body * (1 + 0.1 * fill * bump)
        half_w = 0.008 + body * (0.012 + fill * (0.012 + 0.022 * bump))
        z = -0.16 * t * t - 0.1 * smoothstep(0.88, 1.0, t)
        row = []
        for k in range(sides):
            a = 2 * math.pi * k / sides
            row.append(b.v((t, half_w * math.cos(a), z + half_h * math.sin(a))))
        rows.append(row)
    for i in range(rings):
        for k in range(sides):
            k2 = (k + 1) % sides
            b.f([rows[i][k], rows[i + 1][k], rows[i + 1][k2], rows[i][k2]], "fasole_pod")
    b.f(rows[0], "fasole_pod")
    b.f(rows[-1][::-1], "fasole_pod")
    return b


def make_parts():
    """Piesele pentru planta crescută nod cu nod în web (`lab/plantShape.ts`), fiecare cu originea la prindere.

    Lungime 1 (se scalează în web), în lungul lui +X, cu fața de sus spre +Z (Y în GLB).
    Morph targets: frunzele `folded` (împăturită în mugure) și `wilt`; cotiledonul `shrivel`.
    """
    mats = reset_scene()
    zero, flat = Vector((0, 0, 0)), Matrix.Identity(3)

    def blade(shape, wide, **kw):
        b = Builder()
        b.blade(zero, flat, 1.0, shape, wide=wide, **kw)
        return b

    for name, shape, wide in (
        ("part_leaf", "heart", (1.0, 1.0)),
        ("part_leaflet", "leaflet", (1.05, 1.05)),
        ("part_leaflet_left", "leaflet", (0.8, 1.2)),
        ("part_leaflet_right", "leaflet", (1.2, 0.8)),
    ):
        b = blade(shape, wide, fold=0.23, curl=0.15, wave=0.025)
        make_object(name, b, mats, {
            "folded": blade(shape, wide, fold=5.0, curl=-0.1, wave=0.0).verts,
            "wilt": blade(shape, wide, fold=1.1, curl=0.42, wave=0.05).verts,
        })

    def cotyledon(shrivel):
        b = Builder()
        b.cotyledon(zero, flat, 1.0, shrivel=shrivel, stalk=False)
        return b

    make_object("part_cotyledon", cotyledon(0.0), mats, {"shrivel": cotyledon(0.8).verts})
    make_object("part_flower", bean_flower(1.0, 0.0), mats, {
        "bud": bean_flower(0.0, 0.0).verts,
        "wither": bean_flower(0.35, 1.0).verts,
    })
    make_object("part_pod", bean_pod(0.0), mats, {"filled": bean_pod(1.0).verts})
    export("fasole_parts")


def main():
    os.makedirs(OUT, exist_ok=True)
    make_parts()
    if "--parts" in sys.argv:
        return
    make_pot()
    if "--stages" not in sys.argv:
        return
    make_germ()
    for i, (name, cfg) in enumerate(STAGES.items()):
        make_stage(name, cfg, 11 + i)


main()
