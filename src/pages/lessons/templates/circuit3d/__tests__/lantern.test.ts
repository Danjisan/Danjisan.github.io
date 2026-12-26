import { describe, expect, it } from "vitest";
import { PerspectiveCamera } from "three";
import type { CircuitTerminalRef } from "../../circuit/types";
import { LED_AT, terminalKey } from "../layout";
import {
  BUTTON_A, BUTTON_B, CELL, CELLS_MINUS, CELLS_PLUS, GAP_AT, HEAD_FRONT, LANTERN_TERMINALS, LED_MINUS, LED_PLUS, LINKS, LOOSE_AT, POSES, RED_FROM,
  RES_A, RES_B, SHELL, WALL, lanternTerminalAt, linkCurve, place, poseAt, type LinkId,
} from "../lantern/lanternLayout";
import { LED_MAX_A, runLantern, tryClip } from "../lantern/repair";
import { START_VIEW, applyView, toScreen } from "../view";
import { wireShapes } from "../wires";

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
    const { ledCurrent } = runLantern(true, GAP_AT);
    expect(ledCurrent).toBeGreaterThan(0.015);
    expect(ledCurrent).toBeLessThan(LED_MAX_A);
    expect(runLantern(true, null).ledCurrent).toBe(0);
    expect(runLantern(false, GAP_AT).ledCurrent).toBe(0);
  });

  it("cleștele roșu ține doar la rezistor; în rest spunem ce s-ar întâmpla", () => {
    const at = (nodeId: string, terminal: string) => tryClip({ nodeId, terminal } as CircuitTerminalRef);
    expect(at("res", "b")).toBe("works");
    expect(at("res", "a")).toBe("burns");
    expect(at("led", "+")).toBe("burns");
    for (const [n, t] of [["led", "-"], ["sw", "a"], ["sw", "b"]]) expect(at(n, t)).toBe("short");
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
