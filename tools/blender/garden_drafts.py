"""
Modele de lucru (schițe) pentru laboratorul de fasole — vezi docs/garden-lab-plan.md.

Rulare, din rădăcina repo-ului:
    blender -b --factory-startup --python tools/blender/garden_drafts.py

Scrie în public/garden/fasole/draft/ (ignorat de git):
    garden_pot_glass.glb, fasole_germ.glb, fasole_sprout.glb, fasole_grow.glb,
    fasole_flower.glb, fasole_mature.glb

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

import bpy
from mathutils import Matrix, Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "public", "garden", "fasole", "draft")

# --- Ghiveci --------------------------------------------------------------------------------

X_IN = 0.065
WALL = 0.005
Y_GLASS_OUT = -0.0065
Y_GLASS_IN = -0.004
Y_SOIL_FRONT = 0.0004
Y_BACK_IN = 0.036
Z_BOTTOM_IN = -0.155
Z_RIM = 0.01

# Rădăcinile rămân în interior, sub suprafața solului
ROOT_X_MAX = X_IN - 0.004
ROOT_Z_MIN = Z_BOTTOM_IN + 0.004
ROOT_Z_MAX = -0.004

CROWN_Z = -0.02
STEM_SEGS = 16

MATERIALS = {
    "fasole_leaf": ("#4c8a35", 0.75, 1.0),
    "fasole_stem": ("#78a64a", 0.7, 1.0),
    "fasole_cotyledon": ("#c9c46a", 0.7, 1.0),
    "fasole_seed": ("#7b2d26", 0.45, 1.0),
    "fasole_root": ("#eadfc4", 0.85, 1.0),
    "fasole_nodule": ("#d9a69a", 0.7, 1.0),
    "fasole_flower": ("#efe6f5", 0.6, 1.0),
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


class Builder:
    def __init__(self):
        self.verts = []
        self.faces = []
        self.mats = []
        self.smooth = []
        self.names = list(MATERIALS)

    def v(self, p):
        self.verts.append((p[0], p[1], p[2]))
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


# --- Planta ---------------------------------------------------------------------------------

STAGES = {
    "fasole_sprout": dict(
        height=0.10, stem_r=0.0018, cotyledons=1.0,
        unifoliate=dict(z=0.088, length=0.045, width=0.038, petiole=0.012),
        trifoliates=[], top=None, racemes=[], pods=[],
        roots=dict(depth=0.10, laterals=6, sub=0), nodules=4,
    ),
    "fasole_grow": dict(
        height=0.25, stem_r=0.0028, cotyledons=0.55,
        unifoliate=dict(z=0.085, length=0.055, width=0.046, petiole=0.02),
        trifoliates=[(0.13, 0.065, 0.07), (0.175, 0.07, 0.075), (0.215, 0.06, 0.065)],
        top=(0.245, 0.025), racemes=[], pods=[],
        roots=dict(depth=0.145, laterals=10, sub=2), nodules=14,
    ),
    "fasole_flower": dict(
        height=0.38, stem_r=0.0032, cotyledons=0.0,
        unifoliate=dict(z=0.085, length=0.055, width=0.046, petiole=0.02),
        trifoliates=[(0.13, 0.07, 0.075), (0.17, 0.075, 0.08), (0.21, 0.075, 0.08),
                     (0.25, 0.07, 0.078), (0.29, 0.065, 0.072), (0.33, 0.055, 0.062)],
        top=(0.37, 0.03), racemes=[2, 3, 4], pods=[],
        roots=dict(depth=0.15, laterals=12, sub=3), nodules=22,
    ),
    "fasole_mature": dict(
        height=0.45, stem_r=0.0034, cotyledons=0.0,
        unifoliate=dict(z=0.085, length=0.055, width=0.046, petiole=0.02),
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
        top_yaw=rng.uniform(0, 2 * math.pi),
        pods=[[(rng.uniform(-0.5, 0.5), rng.uniform(0.085, 0.11), rng.uniform(0.01, 0.03)) for _ in range(2)]
              for _ in cfg["pods"]],
        flowers=[[rng.uniform(-0.6, 0.6) for _ in range(3)] for _ in cfg["racemes"]],
    )


def stem_points(cfg, wilt, etiol):
    length = (cfg["height"] - CROWN_Z) * (1 + etiol)
    ds = length / STEM_SEGS
    pos = Vector((0, 0, CROWN_Z))
    pts = [pos.copy()]
    for i in range(STEM_SEGS):
        s = (i + 0.5) / STEM_SEGS
        bend = (wilt * math.radians(75) * smoothstep(0.5, 1.0, s)
                + etiol * math.radians(150) * smoothstep(0.86, 1.0, s))
        pos = pos + Vector((math.sin(bend), 0, math.cos(bend))) * ds
        pts.append(pos.copy())
    return pts


def point_at(pts, cfg, z):
    """Punctul de pe tulpină care, la planta normală, ar fi la înălțimea `z`."""
    s = (z - CROWN_Z) / (cfg["height"] - CROWN_Z)
    x = min(STEM_SEGS - 1e-6, max(0.0, s * STEM_SEGS))
    i = int(x)
    return pts[i].lerp(pts[i + 1], x - i)


def petiole_and_leaflets(b, node, yaw, petiole, length, wilt, etiol, hotspots=None, key=None):
    size = 1 - 0.55 * etiol
    petiole *= 1 + 0.2 * etiol
    p_pitch = math.radians(lerp(lerp(35, -25, wilt), 70, etiol))
    l_pitch = math.radians(lerp(lerp(10, -65, wilt), 55, etiol))
    fold = lerp(0.2, 0.55, wilt) + 0.6 * etiol
    curl = lerp(0.12, 0.55, wilt)
    m = orient(yaw, p_pitch)
    pts = [node + m @ Vector((petiole * t, 0, 0.15 * petiole * math.sin(math.pi * t))) for t in (0, 0.25, 0.5, 0.75, 1)]
    b.tube(pts, [0.0012, 0.0011, 0.001, 0.0009, 0.0008], "fasole_stem", sides=5, cap_end=False)
    tip = pts[-1]
    back = tip - (m @ Vector((0.006, 0, 0)))
    center = b.leaf(tip, yaw, l_pitch, length * size, 0.65 * length * size, "fasole_leaf", fold=fold, curl=curl)
    for side in (-1, 1):
        b.leaf(back, yaw + side * math.radians(80), l_pitch - math.radians(5), 0.85 * length * size,
               0.55 * length * size, "fasole_leaf", fold=fold, curl=curl)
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
    b.ellipsoid(pts[-1], (0.002, 0.002, 0.003), "fasole_leaf", u=6, v=4)
    if hotspots is not None:
        hotspots["hotspot_stem"] = point_at(pts, cfg, 0.35 * cfg["height"])

    cot = cfg["cotyledons"]
    if cot > 0:
        node = point_at(pts, cfg, 0.055)
        for side in (-1, 1):
            tilt = math.radians(lerp(lerp(25, -40, wilt), 70, etiol))
            offset = lerp(0.007, 0.004, etiol) * cot
            rot = Matrix.Rotation(side * -tilt, 3, "X")
            c = node + Vector((0, side * offset, 0))
            b.ellipsoid(c, (0.009 * cot, 0.0055 * cot, 0.0035 * cot), "fasole_cotyledon", rot=rot)
            if hotspots is not None and side == -1:
                hotspots["hotspot_seed"] = c

    uni = cfg["unifoliate"]
    node = point_at(pts, cfg, uni["z"])
    size = 1 - 0.55 * etiol
    pitch = math.radians(lerp(lerp(25, -65, wilt), 60, etiol))
    for k, yaw in enumerate((plan["uni_yaw"], plan["uni_yaw"] + math.pi)):
        m = orient(yaw, math.radians(lerp(30, -20, wilt)))
        p_tip = node + m @ Vector((uni["petiole"] * (1 + 0.2 * etiol), 0, 0))
        b.tube([node, node.lerp(p_tip, 0.5), p_tip], [0.001, 0.0009, 0.0008], "fasole_stem", sides=5, cap_end=False)
        center = b.leaf(p_tip, yaw, pitch, uni["length"] * size, uni["width"] * size, "fasole_leaf",
                        heart=True, fold=lerp(0.2, 0.55, wilt) + 0.6 * etiol, curl=lerp(0.1, 0.5, wilt))
        if hotspots is not None and k == 0 and not cfg["trifoliates"]:
            hotspots["hotspot_leaf"] = center

    for k, (z, petiole, length) in enumerate(cfg["trifoliates"]):
        petiole_and_leaflets(b, point_at(pts, cfg, z), plan["tri_yaw"][k], petiole, length, wilt, etiol,
                             hotspots, "hotspot_leaf" if k == 1 else None)

    if cfg["top"]:
        z, length = cfg["top"]
        petiole_and_leaflets(b, point_at(pts, cfg, z), plan["top_yaw"], 0.01, length, wilt, etiol)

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
        export_cameras=False,
        export_lights=False,
    )
    tris = sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == "MESH" for p in o.data.polygons)
    print(f"[garden_drafts] {name}.glb  {tris} triunghiuri  {os.path.getsize(path) // 1024} KB")


def make_pot():
    mats = reset_scene()
    rng = random.Random(7)
    b = Builder()
    b.box((-X_IN - WALL, Y_GLASS_OUT - 0.001, Z_BOTTOM_IN - WALL), (X_IN + WALL, Y_BACK_IN + WALL, Z_BOTTOM_IN), "pot_body")
    b.box((-X_IN, Y_BACK_IN, Z_BOTTOM_IN), (X_IN, Y_BACK_IN + WALL, Z_RIM), "pot_body")
    for side in (-1, 1):
        x0, x1 = sorted((side * X_IN, side * (X_IN + WALL)))
        b.box((x0, Y_GLASS_OUT - 0.001, Z_BOTTOM_IN), (x1, Y_BACK_IN + WALL, Z_RIM), "pot_body")
    make_object("pot_body", b, mats)

    g = Builder()
    g.box((-X_IN, Y_GLASS_OUT, Z_BOTTOM_IN), (X_IN, Y_GLASS_IN, Z_RIM), "pot_glass")
    make_object("pot_glass", g, mats)

    s = Builder()
    s.box((-X_IN, Y_SOIL_FRONT, Z_BOTTOM_IN), (X_IN, Y_BACK_IN, 0.0), "soil")
    nx, ny = 14, 4
    grid = []
    for j in range(ny + 1):
        row = []
        for i in range(nx + 1):
            x = lerp(-X_IN, X_IN, i / nx)
            y = lerp(Y_SOIL_FRONT, Y_BACK_IN, j / ny)
            z = 0.0 if j == 0 or i in (0, nx) else rng.uniform(0.0004, 0.0025)
            row.append(s.v((x, y, z)))
        grid.append(row)
    for j in range(ny):
        for i in range(nx):
            s.f([grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]], "soil", smooth=False)
    make_object("soil", s, mats)

    st = Builder()
    for _ in range(16):
        r = rng.uniform(0.0015, 0.0035)
        c = Vector((rng.uniform(-X_IN + 0.006, X_IN - 0.006), Y_SOIL_FRONT + 0.0004, rng.uniform(Z_BOTTOM_IN + 0.006, -0.008)))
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


def main():
    os.makedirs(OUT, exist_ok=True)
    make_pot()
    make_germ()
    for i, (name, cfg) in enumerate(STAGES.items()):
        make_stage(name, cfg, 11 + i)


main()
