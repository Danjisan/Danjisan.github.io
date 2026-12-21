"""
Textura frunzelor de fasole, generată din formule (fără poze): nervuri + relief.

O singură imagine pentru ambele forme: jumătatea stângă = frunza simplă (inimă), dreapta = foliola.
- culoarea e aproape gri: în web se înmulțește cu `material.color` (verde / palid / maro din starea plantei);
- normal map-ul dă nervurile adâncite și suprafața încrețită dintre ele.

Forma frunzelor (`SHAPES`) stă tot aici, ca mesh-ul și textura să folosească același contur.
"""

import math

import bpy
import numpy as np

SIZE = 512
X_MIN = -0.2  # lobii inimii ies în spatele codiței
X_SPAN = 1.25

# `width`: jumătatea de lățime de-a lungul frunzei (fracții din lungime).
# `base`: cât se retrage marginea bazei față de codiță: negativ = lobi, pozitiv = bază în pană.
SHAPES = {
    "heart": dict(
        width=[(0, 0.33), (0.1, 0.42), (0.24, 0.46), (0.4, 0.425), (0.55, 0.34), (0.7, 0.22), (0.82, 0.11), (0.91, 0.04), (1, 0)],
        base=-0.17, slot=0,
    ),
    "leaflet": dict(
        width=[(0, 0.13), (0.12, 0.265), (0.27, 0.345), (0.42, 0.335), (0.58, 0.25), (0.72, 0.15), (0.84, 0.07), (0.92, 0.03), (1, 0)],
        base=0.08, slot=1,
    ),
}


def half_width(shape, t):
    pts = SHAPES[shape]["width"]
    n = len(pts)
    for i in range(n - 1):
        (t0, w0), (t1, w1) = pts[i], pts[i + 1]
        if t <= t1:
            m0 = (w1 - pts[i - 1][1]) / (t1 - pts[i - 1][0]) if i > 0 else (w1 - w0) / (t1 - t0)
            m1 = (pts[i + 2][1] - w0) / (pts[i + 2][0] - t0) if i + 2 < n else (w1 - w0) / (t1 - t0)
            h = t1 - t0
            s = (t - t0) / h
            return max(0.0, (2 * s**3 - 3 * s**2 + 1) * w0 + (s**3 - 2 * s**2 + s) * h * m0
                       + (-2 * s**3 + 3 * s**2) * w1 + (s**3 - s**2) * h * m1)
    return 0.0


def outline(shape, t, v):
    """Punct din frunza plată (lungime 1): t = 0 bază..1 vârf, v = -1..1 de la o margine la alta."""
    a = abs(v)
    base = SHAPES[shape]["base"]
    # Lobii: rotunzi, cu adâncitura la codiță; pana: marginea pleacă înainte
    bulge = math.sin(math.pi * min(1.0, a * 0.8)) if base < 0 else a ** 1.4
    return t + base * bulge * (1 - t) ** 4, v * half_width(shape, t)


def leaf_uv(shape, x, y):
    return (SHAPES[shape]["slot"] + min(1.0, max(0.0, (x - X_MIN) / X_SPAN))) / 2, y + 0.5


def _veins(shape):
    """Linii frânte (puncte, grosime la bază, grosime la capăt) în frunza plată."""
    lines = [([(t, 0.0) for t in np.linspace(0, 0.98, 14)], 0.011, 0.003)]
    # Perechea de la bază pleacă din codiță, restul de pe nervura principală
    starts = [0.0, 0.15, 0.28, 0.41, 0.54, 0.66, 0.77]
    for k, t0 in enumerate(starts):
        for side in (-1, 1):
            s0 = t0 + (0.03 if side > 0 and k > 0 else 0.0)
            reach = 0.36 if k == 0 else 0.24 - 0.08 * t0
            pts = []
            for q in np.linspace(0, 1, 12):
                t = s0 + reach * q ** 1.25
                if t < 0.99:
                    pts.append((t, side * half_width(shape, t) * 0.93 * math.sin(q * math.pi / 2)))
            lines.append((pts, 0.0065 if k == 0 else 0.005, 0.0015))
    if shape == "heart":
        for side in (-1, 1):
            lines.append(([(-0.02 * q - 0.1 * q * q, side * 0.27 * q) for q in np.linspace(0, 1, 8)], 0.005, 0.0015))
    return lines


def _fields(shape, rng):
    xs = X_MIN + X_SPAN * (np.arange(SIZE) + 0.5) / SIZE
    ys = (np.arange(SIZE) + 0.5) / SIZE - 0.5
    x, y = np.meshgrid(xs, ys)

    vein = np.zeros_like(x)
    dist = np.full_like(x, 9.0)
    for pts, r0, r1 in _veins(shape):
        n = len(pts) - 1
        for i in range(n):
            (ax, ay), (bx, by) = pts[i], pts[i + 1]
            dx, dy = bx - ax, by - ay
            q = np.clip(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1)
            d = np.hypot(x - ax - q * dx, y - ay - q * dy)
            r = r0 + (r1 - r0) * (i + q) / n
            vein = np.maximum(vein, np.clip(1.5 - d / r, 0, 1))
            dist = np.minimum(dist, d)

    # Rețeaua fină: marginile celulelor dintre puncte împrăștiate
    step = 0.062
    cells = [(cx + rng.uniform(-0.4, 0.4) * step, cy + rng.uniform(-0.4, 0.4) * step)
             for cx in np.arange(X_MIN, X_MIN + X_SPAN + step, step) for cy in np.arange(-0.5, 0.5 + step, step)]
    f1 = np.full_like(x, 9.0)
    f2 = np.full_like(x, 9.0)
    for cx, cy in cells:
        d = np.hypot(x - cx, y - cy)
        f2 = np.where(d < f1, f1, np.minimum(f2, d))
        f1 = np.minimum(f1, d)
    edge = f2 - f1
    net = np.clip(1 - edge / 0.0065, 0, 1)
    puff = np.clip(edge / 0.035, 0, 1)
    return vein, net, puff, np.clip(dist / 0.035, 0, 1)


def _image(name, rgb, data):
    h, w, _ = rgb.shape
    img = bpy.data.images.new(name, w, h, alpha=False)
    if data:
        img.colorspace_settings.name = "Non-Color"
    px = np.ones((h, w, 4), dtype=np.float32)
    px[..., :3] = rgb
    img.pixels.foreach_set(px.ravel())
    img.pack()
    return img


_cache = {}


def _arrays():
    if _cache:
        return _cache
    rng = np.random.default_rng(5)
    colors, normals = [], []
    for shape in SHAPES:
        vein, net, puff, away = _fields(shape, rng)
        light = np.clip(vein + 0.5 * net, 0, 1)[..., None]
        blade = np.array([0.66, 0.73, 0.62]) * (0.92 + 0.08 * puff[..., None])
        linear = blade * (1 - light) + np.array([1.0, 1.0, 0.9]) * light
        colors.append(np.where(linear <= 0.0031308, linear * 12.92, 1.055 * linear ** (1 / 2.4) - 0.055))

        smooth = lambda a: a * a * (3 - 2 * a)
        height = 0.0042 * smooth(puff) + 0.009 * smooth(away) + 0.002 * vein
        gy, gx = np.gradient(height, 1 / SIZE, X_SPAN / SIZE)
        n = np.dstack([-gx, -gy, np.ones_like(gx)])
        n /= np.linalg.norm(n, axis=2, keepdims=True)
        normals.append(n * 0.5 + 0.5)
    _cache["color"] = np.concatenate(colors, axis=1)
    _cache["normal"] = np.concatenate(normals, axis=1)
    return _cache


def leaf_images():
    """Imaginile, create din nou în fișierul Blender curent (scena se golește între modele)."""
    a = _arrays()
    return _image("fasole_leaf_color", a["color"], False), _image("fasole_leaf_normal", a["normal"], True)
