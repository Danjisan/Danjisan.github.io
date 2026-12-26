import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { BODIES, SIDE_REACH, SWITCH_AT, TERMINALS, terminalKey } from "../layout";
import { HANDLE_END, HINGE_Y, JAW, KNIFE_BASE, OPEN_ANGLE, ROCKER_BOX } from "../pieces/switchSpec";
import { START_VIEW, applyView, toScreen } from "../view";

const PHONE = { width: 375, height: 812 };

describe("întrerupătorul poate intra în circuit", () => {
  it("corpul ocupă locul de la proba 1 și lasă loc capetelor", () => {
    const { min, max } = BODIES.sw;
    for (const { x, z } of [KNIFE_BASE, ROCKER_BOX]) {
      expect(x).toBeLessThanOrEqual(max.x - min.x);
      expect(SIDE_REACH - z / 2).toBeGreaterThan(0.25);
    }
  });

  it("mânerul nu acoperă niciun capăt, nici ridicat, nici coborât", () => {
    const camera = new PerspectiveCamera();
    applyView(camera, START_VIEW, PHONE);
    const ends = TERMINALS.filter((t) => t.nodeId === "sw").map((t) => toScreen(t.position, camera, PHONE));
    expect(TERMINALS.filter((t) => t.nodeId === "sw").map(terminalKey)).toHaveLength(2);
    for (const angle of [0, OPEN_ANGLE]) {
      const tip = new Vector3(SWITCH_AT.x, HINGE_Y + Math.sin(angle) * HANDLE_END, SWITCH_AT.z - JAW + Math.cos(angle) * HANDLE_END);
      const at = toScreen(tip, camera, PHONE);
      for (const end of ends) expect(Math.hypot(at.x - end.x, at.y - end.y)).toBeGreaterThan(14);
    }
  });
});
