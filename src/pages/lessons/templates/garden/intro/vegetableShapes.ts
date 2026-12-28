import { BufferGeometry, CylinderGeometry, SphereGeometry, Vector3 } from "three";
import { blade, joined, painted, stalk } from "./leafShapes";
import { hash } from "./soil";

/** Roșia, morcovul și salata, fiecare ca o singură plasă cu baza în origine (m). */

/** Unde atârnă roșiile pe tulpină și cât de coapte sunt (0 = verde, 1 = roșu) */
export const TOMATOES = [
  [0.05, 0.13, 0.035, 0.026, 1], [0.012, 0.115, 0.055, 0.024, 1], [0.062, 0.095, 0.01, 0.022, 0.85],
  [-0.05, 0.235, 0.03, 0.025, 1], [-0.03, 0.21, 0.056, 0.023, 0.75], [-0.066, 0.2, 0.004, 0.02, 0.9],
  [0.045, 0.33, 0.03, 0.021, 0.45], [0.02, 0.31, 0.05, 0.019, 0.2], [0.06, 0.305, 0.0, 0.017, 0.05],
].map(([x, y, z, radius, ripe]) => ({ position: new Vector3(x, y, z), radius, ripe }));

/** Frunză de roșie: perechi de foliole zimțate pe o codiță arcuită. */
function tomatoLeaf(length: number, k: number): BufferGeometry {
  const at = (u: number) => new Vector3(length * u, length * (0.32 * u - 0.52 * u * u), 0);
  const parts = [stalk([0, 0.35, 0.7, 1].map(at), 0.0018, "#6f9a45", 6, 4)];
  const leaflet = (u: number, side: number, size: number) => {
    const p = at(u);
    parts.push(
      blade({ length: size, width: size * 0.78, curl: 0.8, fold: 0.22, teeth: 0.7, base: "#2f6a24", tip: "#4f9036", steps: 7 })
        .rotateX(side * -0.25)
        .rotateY(side * -(0.95 + 0.2 * hash(k, u * 10)))
        .translate(p.x, p.y, p.z),
    );
  };
  for (const [u, size] of [[0.3, 0.36], [0.56, 0.5], [0.8, 0.46]]) for (const side of [-1, 1]) leaflet(u, side, size * length);
  leaflet(0.97, 0, 0.54 * length);
  return joined(parts);
}

export function tomatoPlant(): BufferGeometry {
  const stem = (y: number) => new Vector3(0.012 * Math.sin(y * 14), y, 0.01 * Math.cos(y * 11));
  const parts = [stalk([0, 0.1, 0.2, 0.3, 0.4, 0.47].map(stem), 0.0048, "#5f8f3a", 18, 6)];
  for (let i = 0; i < 17; i++) {
    const y = 0.06 + i * 0.0255;
    const p = stem(y);
    const length = (0.19 - 0.005 * i) * (0.9 + 0.25 * hash(i, 3, 7));
    parts.push(tomatoLeaf(length, i).rotateZ(0.2 + 0.03 * i).rotateY(i * 2.4 + 0.4).translate(p.x, p.y, p.z));
  }
  for (const { position } of TOMATOES) {
    const from = stem(position.y + 0.035);
    parts.push(stalk([from, from.clone().lerp(position, 0.6).setY(position.y + 0.04), position], 0.0014, "#6f9a45", 5, 4));
  }
  return joined(parts);
}

export function stake(): BufferGeometry {
  return painted(new CylinderGeometry(0.006, 0.007, 0.62, 7).translate(0, 0.25, -0.02), "#b98a5c");
}

/** Roșie cu raza 1, turtită puțin, cu coada sus */
export const tomatoFruit = () => new SphereGeometry(1, 16, 12).scale(1.06, 0.92, 1.06);

export function tomatoCalyx(): BufferGeometry {
  return joined(
    [0, 1, 2, 3, 4].map((i) =>
      blade({ length: 0.75, width: 0.26, curl: 1.1, fold: 0.1, base: "#3f7a2b", tip: "#5f9e3c", steps: 3 })
        .rotateY(i * 1.257)
        .translate(0, 0.9, 0),
    ),
  );
}

export function carrot(): BufferGeometry {
  const parts = [painted(new SphereGeometry(0.017, 12, 8).scale(1, 0.75, 1).translate(0, 0.004, 0), "#e8772a")];
  for (let f = 0; f < 9; f++) {
    const length = 0.14 + 0.06 * hash(f, 1, 8);
    const out = 0.3 + 0.55 * hash(f, 2, 8);
    const at = (u: number) => new Vector3(length * out * u * (0.5 + 0.5 * u), length * (u - 0.3 * out * u * u), 0);
    const frond = [stalk([0, 0.35, 0.7, 1].map(at), 0.0011, "#7fae4c", 6, 4)];
    for (let i = 0; i < 9; i++) {
      const u = 0.32 + 0.075 * i;
      const p = at(u);
      const size = 0.05 * (1.12 - 0.75 * u);
      for (const side of [-1, 1]) {
        // O crenguță pufoasă: trei fire subțiri, ca un evantai
        for (const [turn, scale] of [[-0.5, 0.7], [0, 1], [0.5, 0.7]]) {
          frond.push(
            blade({ length: size * scale, width: size * 0.24, curl: 0.5, fold: 0.2, base: "#3e8a30", tip: "#6db447", steps: 2, thin: true })
              .rotateZ(0.45)
              .rotateY(side * (1.05 + turn))
              .translate(p.x, p.y, p.z),
          );
        }
      }
    }
    parts.push(joined(frond).rotateY(f * 2.4));
  }
  return joined(parts);
}

/** Salată creață: frunze mari pe margine, tot mai mici și mai deschise spre mijloc. */
export function lettuce(red: boolean): BufferGeometry {
  const rings = [
    { count: 7, length: 0.115, width: 0.12, up: 0.5, curl: 0.6 },
    { count: 6, length: 0.095, width: 0.1, up: 0.95, curl: 0.55 },
    { count: 5, length: 0.075, width: 0.078, up: 1.15, curl: 0.25 },
    { count: 3, length: 0.056, width: 0.055, up: 1.4, curl: -0.2 },
  ];
  const tips = red ? ["#7d1f3c", "#8f2a45", "#a34a4e", "#9fb552"] : ["#5da33a", "#79bb48", "#9bd05d", "#bfe07f"];
  return joined(
    rings.flatMap(({ count, length, width, up, curl }, r) =>
      Array.from({ length: count }, (_, i) =>
        blade({
          length, width, curl, fold: 0.3, ruffle: 0.0085, belly: 1.6, steps: 13, phase: i * 2 + r,
          base: red ? "#9a5a52" : "#cfe7a0", tip: tips[r],
        })
          .rotateZ(up + 0.12 * (hash(i, r, 9) - 0.5))
          .rotateY((i / count) * 2 * Math.PI + r * 0.5),
      ),
    ),
  );
}
