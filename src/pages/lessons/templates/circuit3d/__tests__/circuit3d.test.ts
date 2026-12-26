import { PerspectiveCamera, Box3, MathUtils, type Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { parseCircuitMetadata } from "../../circuit/parseMetadata";
import { simulateCircuit } from "../../circuit/logic/simulateCircuit";
import type { CircuitEdge } from "../../circuit/types";
import { BODIES, TERMINALS, initialNodes, terminalAt, terminalKey } from "../layout";
import { FINGER_OFFSET, PICK_RADIUS, deleteSpot, nearest } from "../picking";
import {
  INSET_BOTTOM,
  INSET_TOP,
  LIMITS,
  START_VIEW,
  applyView,
  clampView,
  rayAt,
  rotateView,
  toScreen,
  zoomView,
  onPlane,
  type View,
} from "../view";
import { canConnect, clipsOn, connect, moveEnd, specOf, wireShapes } from "../wires";

const PHONE = { width: 375, height: 812 };
const deg = MathUtils.degToRad;

function screenOf(points: Vector3[], view: View) {
  const camera = new PerspectiveCamera();
  applyView(camera, view, PHONE);
  return points.map((p) => toScreen(p, camera, PHONE));
}

function closestPair(view: View): number {
  const points = screenOf(TERMINALS.map((t) => t.position), view);
  let best = Infinity;
  points.forEach((a, i) =>
    points.slice(i + 1).forEach((b) => {
      best = Math.min(best, Math.hypot(a.x - b.x, a.y - b.y));
    }),
  );
  return best;
}

const SERIES: [string, string][] = [
  ["bat:+", "sw:a"],
  ["sw:b", "led:+"],
  ["led:-", "res:a"],
  ["res:b", "bat:-"],
];
const byKey = (key: string) => TERMINALS.find((t) => terminalKey(t) === key)!;
const series = () => SERIES.reduce<CircuitEdge[]>((edges, [a, b]) => connect(edges, byKey(a), byKey(b)), []);

describe("alegerea capătului", () => {
  const candidates = [
    { id: "a", screen: { x: 100, y: 100 } },
    { id: "b", screen: { x: 150, y: 100 } },
  ];

  it("ia cel mai apropiat, nu primul din rază", () => {
    expect(nearest(candidates, [{ x: 127, y: 100 }])?.id).toBe("b");
    expect(nearest(candidates, [{ x: 123, y: 100 }])?.id).toBe("a");
  });

  it("dincolo de rază nu ia nimic", () => {
    expect(nearest(candidates, [{ x: 100, y: 100 + PICK_RADIUS }])?.id).toBe("a");
    expect(nearest(candidates, [{ x: 100, y: 101 + PICK_RADIUS }])).toBeNull();
  });

  it("la tras merge și cu degetul pe capăt, și cu cleștele de deasupra degetului", () => {
    const drop = (x: number, y: number) => nearest(candidates, [{ x, y }, { x, y: y - FINGER_OFFSET }])?.id;
    expect(drop(100, 100)).toBe("a");
    expect(drop(100, 100 + FINGER_OFFSET)).toBe("a");
    expect(drop(100, 200)).toBeUndefined();
  });
});

describe("distanța dintre capete pe 375×812", () => {
  it("la vederea de pornire e de cel puțin 100 px, cu degetul mare în minte", () => {
    expect(closestPair(START_VIEW)).toBeGreaterThanOrEqual(100);
  });

  it("e de cel puțin 44 px din orice unghi permis, chiar și cu masa depărtată la maximum", () => {
    let worst = Infinity;
    for (let azimuth = -75; azimuth <= 75; azimuth += 5) {
      for (const elevation of [40, 48, 55, 65, 75, 82]) {
        const view = { ...START_VIEW, azimuth: deg(azimuth), elevation: deg(elevation), zoom: LIMITS.maxZoom };
        expect(clampView(view)).toEqual(view);
        worst = Math.min(worst, closestPair(view));
      }
    }
    expect(worst).toBeGreaterThanOrEqual(44);
  });
});

describe("vederea", () => {
  it("din orice unghi, la zoom 1, capetele rămân între text și butoane", () => {
    for (let azimuth = -75; azimuth <= 75; azimuth += 15) {
      for (const elevation of [40, 55, 82]) {
        for (const p of screenOf(TERMINALS.map((t) => t.position), { ...START_VIEW, azimuth: deg(azimuth), elevation: deg(elevation) })) {
          expect(p.x).toBeGreaterThan(14);
          expect(p.x).toBeLessThan(PHONE.width - 14);
          expect(p.y).toBeGreaterThan(INSET_TOP - 2);
          expect(p.y).toBeLessThan(PHONE.height - INSET_BOTTOM + 2);
        }
      }
    }
  });

  it("la pornire, nicio piesă nu ascunde un capăt", () => {
    const camera = new PerspectiveCamera();
    applyView(camera, START_VIEW, PHONE);
    for (const t of TERMINALS) {
      const ray = rayAt(toScreen(t.position, camera, PHONE), camera, PHONE);
      for (const { min, max } of Object.values(BODIES)) {
        const hit = ray.intersectBox(new Box3(min, max), t.position.clone());
        if (hit) expect(hit.distanceTo(camera.position)).toBeGreaterThan(t.position.distanceTo(camera.position));
      }
    }
  });

  it("rotirea se oprește la limite", () => {
    const far = rotateView(START_VIEW, 5000, 5000, PHONE);
    expect(far.azimuth).toBeCloseTo(-LIMITS.azimuth);
    expect(far.elevation).toBeCloseTo(LIMITS.maxElevation);
  });

  it("apropierea păstrează sub degete același loc de pe masă", () => {
    const at = { x: 220, y: 420 };
    const camera = new PerspectiveCamera();
    applyView(camera, START_VIEW, PHONE);
    const before = onPlane(at, 0.16, camera, PHONE)!;
    applyView(camera, zoomView(START_VIEW, at, at, 0.7, PHONE), PHONE);
    expect(onPlane(at, 0.16, camera, PHONE)!.distanceTo(before)).toBeLessThan(1e-6);
  });
});

describe("firele", () => {
  it("nu leagă o piesă cu ea însăși și nu dublează un fir", () => {
    const edges = connect([], byKey("bat:+"), byKey("sw:a"));
    expect(canConnect(edges, byKey("led:+"), byKey("led:-"))).toBe(false);
    expect(connect(edges, byKey("sw:a"), byKey("bat:+"))).toBe(edges);
    expect(connect(edges, byKey("bat:+"), byKey("res:b"))).toHaveLength(2);
  });

  it("mută un singur capăt și îl poate pune la loc", () => {
    const edges = connect([], byKey("bat:+"), byKey("sw:a"));
    const moved = moveEnd(edges, "w1", "to", byKey("res:b"));
    expect(terminalKey(moved[0].from)).toBe("bat:+");
    expect(terminalKey(moved[0].to)).toBe("res:b");
    expect(terminalKey(moveEnd(edges, "w1", "to", byKey("sw:a"))[0].to)).toBe("sw:a");
    expect(terminalKey(moveEnd(edges, "w1", "to", byKey("bat:-"))[0].to)).toBe("sw:a");
  });

  it("găsește cleștii prinși de un capăt, cu partea lor de fir", () => {
    const edges = connect(connect([], byKey("bat:+"), byKey("sw:a")), byKey("led:+"), byKey("bat:+"));
    expect(clipsOn(edges, byKey("bat:+"))).toEqual([{ id: "w1", end: "from" }, { id: "w2", end: "to" }]);
    expect(clipsOn(edges, byKey("res:a"))).toEqual([]);
  });

  it("mânerul fiecărui clește e mai aproape de el însuși decât de orice capăt", () => {
    const shapes = wireShapes(series().map(specOf));
    const terminals = screenOf(TERMINALS.map((t) => t.position), START_VIEW);
    for (const grip of screenOf(shapes.flatMap((s) => [s.from.grip, s.to.grip]), START_VIEW)) {
      for (const t of terminals) expect(Math.hypot(grip.x - t.x, grip.y - t.y)).toBeGreaterThan(30);
    }
  });

  it("butonul de ștergere nu acoperă niciun capăt", () => {
    const terminals = screenOf(TERMINALS.map((t) => t.position), START_VIEW);
    for (const shape of wireShapes(series().map(specOf))) {
      const spot = deleteSpot(screenOf(shape.curve.getPoints(20), START_VIEW), terminals, PHONE);
      for (const t of terminals) expect(Math.hypot(spot.x - t.x, spot.y - t.y)).toBeGreaterThan(24 + 14);
    }
  });
});

describe("circuitul cu simulatorul existent", () => {
  const metadata = parseCircuitMetadata({});

  it("cele 4 fire aprind LED-ul doar cu întrerupătorul închis", () => {
    const nodes = initialNodes();
    expect(simulateCircuit(nodes, series(), metadata).ledOn.has("led")).toBe(false);
    const closed = nodes.map((n) => (n.id === "sw" ? { ...n, state: { ...n.state, on: true } } : n));
    const result = simulateCircuit(closed, series(), metadata);
    expect(result.ledOn.has("led")).toBe(true);
    expect(result.ledOvercurrent.size).toBe(0);
  });

  it("toate capetele cunoscute de simulator există pe masă", () => {
    expect(TERMINALS.every((t) => terminalAt(t) === t)).toBe(true);
    expect(new Set(TERMINALS.map(terminalKey)).size).toBe(8);
  });
});
