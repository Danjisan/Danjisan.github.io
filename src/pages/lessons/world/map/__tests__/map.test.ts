import { describe, expect, it } from "vitest";
import { GRADES, growTree, isShown } from "../tree";
import { changeView, lessonCamera, startView, targetAt, zoomAt } from "../mapView";
import { placeLabels, type Box } from "../labels";
import { PLACES } from "../places";

const PHONE = { width: 390, height: 780 };
const DESK = { width: 1200, height: 800 };
const NOTHING = { card: null, controls: [] };
const later = (v: ReturnType<typeof startView>) => new Map([...v.tree.lessons.keys()].map((k) => [k, "later" as const]));

describe("copacul", () => {
  it("are loc pentru fiecare capitol și fiecare lecție, în ambele vederi", () => {
    for (const front of [false, true]) {
      const tree = growTree({ front, years: 8, stretch: 1.45 });
      expect([...tree.chapters.keys()].sort()).toEqual(Object.keys(PLACES).sort());
      expect(tree.lessons.size).toBe(195);
      for (const l of tree.lessons.values()) expect(Number.isFinite(l.x + l.y), l.key).toBe(true);
    }
  });

  it("un capitol crește dintr-unul al aceleiași materii, din alt an", () => {
    for (const [key, { from }] of Object.entries(PLACES)) {
      if (!from) continue;
      expect(PLACES[from], key).toBeDefined();
      expect(from.split("/")[0]).toBe(key.split("/")[0]);
      expect(Number(from.split("/")[1])).toBeLessThan(Number(key.split("/")[1]));
    }
  });
});

describe("harta pe ecran", () => {
  it("la început încape tot copacul, la orice clasă", () => {
    for (const size of [PHONE, DESK]) {
      for (const front of [false, true]) {
        for (const year of GRADES) {
          const v = startView(size, front, year);
          for (const l of v.tree.lessons.values()) {
            if (!isShown(l, year)) continue;
            expect(l.x * v.k + v.x).toBeGreaterThan(0);
            expect(l.x * v.k + v.x).toBeLessThan(size.width);
            expect(l.y * v.k + v.y).toBeGreaterThan(0);
            expect(l.y * v.k + v.y).toBeLessThan(size.height);
          }
        }
      }
    }
  });

  it("la o lecție aleasă se deschide fișa ei, iar o atingere pe punct o găsește", () => {
    const v = startView(PHONE, false, 8);
    const lesson = v.tree.lessons.get("fizica/6/densitatea")!;
    const there = changeView(v, { ...lessonCamera(v, lesson), whole: false });
    expect(there.current).toBe(lesson.key);
    expect(there.large).toBe(true);
    expect(targetAt(there, lesson.x * there.k + there.x, lesson.y * there.k + there.y)).toEqual({ lesson });
  });

  it("de departe, o atingere duce la materie; apropierea ține punctul de sub deget pe loc", () => {
    const v = startView(DESK, false, 8);
    const p = v.tree.nameAt("chimie");
    expect(targetAt(v, p.x * v.k + v.x, p.y * v.k + v.y)).toEqual({ subject: "chimie" });
    const closer = changeView(v, zoomAt(v, 300, 200, 2));
    expect((300 - closer.x) / closer.k).toBeCloseTo((300 - v.x) / v.k);
  });

  it("capitolul și lecția „Inerția” au nume separate pe hartă", () => {
    const v = startView(DESK, false, 8);
    const near = changeView(v, { ...lessonCamera(v, v.tree.lessons.get("fizica/6/inertia")!), k: 1.9, whole: false });
    const keys = placeLabels(near, later(near), NOTHING).map((l) => l.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("numele nu se calcă între ele", () => {
    const touch = (a: Box, b: Box) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
    for (const k of [0.5, 0.9, 1.5]) {
      const v = changeView(startView(PHONE, false, 8), { k, whole: false });
      const free = placeLabels(v, later(v), NOTHING).filter((l) => !l.key.startsWith("year"));
      for (const a of free) for (const b of free) if (a !== b) expect(touch(a.box, b.box), `${k}: ${a.key} / ${b.key}`).toBe(false);
    }
  });
});
