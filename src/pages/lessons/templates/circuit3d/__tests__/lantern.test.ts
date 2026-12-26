import { describe, expect, it } from "vitest";
import { PerspectiveCamera } from "three";
import type { CircuitTerminalRef } from "../../circuit/types";
import { LED_AT, terminalKey } from "../layout";
import {
  BUTTON_A, BUTTON_B, CELL, CELLS_MINUS, CELLS_PLUS, HEAD_FRONT, LANTERN_TERMINALS, LED_MINUS, LED_PLUS, LINKS, LOOSE_AT, POSES, RED_FROM, LANTERN_WIRES, besideHome,
  RES_A, RES_B, SHELL, WALL, lanternTerminalAt, linkCurve, place, poseAt, type LinkId,
} from "../lantern/lanternLayout";
import { BROKEN, LED_MAX_A, pullOff, runLantern, tryClip, wiresWithout } from "../lantern/repair";
import { START_VIEW, applyView, toScreen } from "../view";
import { specOf, wireShapes, type WireSpec } from "../wires";

describe("lanterna", () => {
  it("piesele pornesc din lanternă și ajung exact la locul lor de pe masă", () => {
    for (const id of ["cells", "button", "res", "led"] as const) {
      expect(poseAt(id, 0).position.distanceTo(POSES[id].lantern.position)).toBeLessThan(1e-6);
      expect(poseAt(id, 1).position.distanceTo(POSES[id].table.position)).toBeLessThan(1e-6);
    }
    expect(POSES.led.table.position.z).toBe(LED_AT.z);
  });

  it("arcul, banda și piciorul LED-ului rămân prinse de piese pe tot drumul", () => {
    for (const id of ["spring", "band", "lead", "plus", "minus"] as LinkId[]) {
      const { from, to } = LINKS[id];
      for (const out of [0, 1]) {
        const curve = linkCurve(id, out);
        const key = out ? "table" : "lantern";
        expect(curve.getPoint(0).distanceTo(place(from[key], poseAt(from.piece, out)))).toBeLessThan(1e-6);
        expect(curve.getPoint(1).distanceTo(place(to[key], poseAt(to.piece, out)))).toBeLessThan(1e-6);
      }
      // Fără salturi: între două cadre apropiate, mijlocul se mută puțin.
      for (let out = 0; out < 1; out += 0.02) {
        expect(linkCurve(id, out).getPoint(0.5).distanceTo(linkCurve(id, out + 0.02).getPoint(0.5))).toBeLessThan(0.25);
      }
    }
  });

  it("contactul din față nu atinge bateria: asta e problema de găsit", () => {
    for (const [out, key] of [[0, "lantern"], [1, "table"]] as const) {
      const plus = place(CELLS_PLUS[key], poseAt("cells", out));
      const gap = Math.min(...linkCurve("contact", out).getPoints(20).map((p) => p.distanceTo(plus)));
      expect(gap).toBeGreaterThan(0.08);
      expect(linkCurve("contact", out, true).getPoint(1).distanceTo(plus)).toBeLessThan(1e-6);
    }
  });

  it("bateriile încap în tub, iar lanterna se sprijină pe masă fără să intre în ea", () => {
    expect(CELL.radius).toBeLessThan(0.34 - WALL);
    const { turn } = POSES.cells.lantern;
    expect(turn.length()).toBeCloseTo(1);
    const lowest = SHELL.map(([z, r]) => 0.527 - Math.sin(0.0667) * z - Math.cos(0.0667) * r);
    expect(Math.min(...lowest)).toBeGreaterThan(-0.02);
    expect(HEAD_FRONT).toBeLessThan(-2.5);
  });

  it("la 4,5 V și 100 Ω, LED-ul luminează fără să se ardă, iar cu cleștele desprins nu", () => {
    const { ledCurrent } = runLantern(true, LANTERN_WIRES);
    expect(ledCurrent).toBeGreaterThan(0.015);
    expect(ledCurrent).toBeLessThan(LED_MAX_A);
    expect(runLantern(true, wiresWithout(BROKEN.id)).ledCurrent).toBe(0);
    expect(runLantern(false, LANTERN_WIRES).ledCurrent).toBe(0);
  });

  it("cleștele roșu ține doar la rezistor; în rest spunem ce s-ar întâmpla", () => {
    const at = (nodeId: string, terminal: string) => tryClip(BROKEN, { nodeId, terminal } as CircuitTerminalRef);
    expect(at("res", "b")).toBe("works");
    expect(at("res", "a")).toBe("burns");
    expect(at("led", "+")).toBe("burns");
    for (const [n, t] of [["led", "-"], ["sw", "a"], ["sw", "b"]]) expect(at(n, t)).toBe("short");
  });

  it("oricare fir ai scoate, LED-ul se stinge și nu mai curge nimic nicăieri", () => {
    for (const { id } of LANTERN_WIRES) {
      const { ledCurrent, currents } = runLantern(true, wiresWithout(id));
      expect(ledCurrent, id).toBe(0);
      for (const current of currents.values()) expect(Math.abs(current), id).toBeLessThan(1e-6);
    }
  });

  it("orice clește scos merge pus la loc, iar în alt loc nu trece drept reparat", () => {
    for (const { id } of LANTERN_WIRES) for (const end of ["from", "to"] as const) {
      const wire = pullOff(id, end);
      for (const { nodeId, terminal } of LANTERN_TERMINALS) {
        const key = terminalKey({ nodeId, terminal });
        if (key === terminalKey(wire.fixed)) continue;
        expect(tryClip(wire, { nodeId, terminal }) === "works", `${id} ${end} ${key}`).toBe(key === terminalKey(wire.home));
      }
    }
  });

  it("un clește scos cu o atingere stă la loc de deget față de capete", () => {
    const phone = { width: 375, height: 812 };
    const camera = new PerspectiveCamera();
    applyView(camera, START_VIEW, phone);
    for (const { id } of LANTERN_WIRES) for (const end of ["from", "to"] as const) {
      const wire = pullOff(id, end);
      const spec: WireSpec = { id, from: { terminal: wire.fixed }, to: { free: besideHome(wire.home) } };
      const shape = wireShapes([...wiresWithout(id).map(specOf), spec], lanternTerminalAt).find((s) => s.id === id)!;
      const grip = toScreen(shape.to.grip, camera, phone);
      for (const t of LANTERN_TERMINALS) {
        const p = toScreen(t.position, camera, phone);
        expect(Math.hypot(p.x - grip.x, p.y - grip.y), `${id} ${end} ${terminalKey(t)}`).toBeGreaterThan(40);
      }
    }
  });

  it("cleștele desprins se apucă de mijloc, nu doar de coadă", () => {
    const [red] = wireShapes([{ id: "red", from: { terminal: RED_FROM }, to: { free: LOOSE_AT } }], lanternTerminalAt);
    expect(red.to.grip.distanceTo(LOOSE_AT)).toBeLessThan(0.25);
  });

  it("capetele pieselor cad exact unde se prind cleștii și au loc de deget între ele", () => {
    const ends: [string, typeof CELLS_PLUS][] = [
      ["bat:+", CELLS_PLUS], ["bat:-", CELLS_MINUS], ["sw:a", BUTTON_A], ["sw:b", BUTTON_B],
      ["led:+", LED_PLUS], ["led:-", LED_MINUS], ["res:a", RES_A], ["res:b", RES_B],
    ];
    for (const [key, end] of ends) {
      const terminal = LANTERN_TERMINALS.find((t) => terminalKey(t) === key)!;
      expect(place(end.table, poseAt(end.piece, 1)).distanceTo(terminal.position)).toBeLessThan(1e-6);
    }
    const phone = { width: 375, height: 812 };
    const camera = new PerspectiveCamera();
    applyView(camera, START_VIEW, phone);
    const points = [...LANTERN_TERMINALS.map((t) => t.position), LOOSE_AT].map((p) => toScreen(p, camera, phone));
    points.forEach((a, i) => points.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(60)));
  });
});
