import { describe, expect, it } from "vitest";
import { COLBY, placeColby, type Rect } from "../placeColby";

const BUBBLE = { width: 210, height: 64 };
const box = (left: number, top: number, width: number, height: number): Rect => ({ left, top, right: left + width, bottom: top + height });
const overlap = (a: Rect, b: Rect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

describe("locul lui Colby", () => {
  it("rămâne pe ecran și nu acoperă ce arată, oriunde e ținta", () => {
    for (const screen of [{ width: 360, height: 640 }, { width: 1280, height: 800 }]) {
      for (let x = 0; x <= screen.width - 46; x += 31) {
        for (let y = 10; y <= screen.height - 56; y += 47) {
          const target = box(x, y, 46, 46);
          const p = placeColby(target, BUBBLE, screen);
          const bubble = box(p.bubble.x, p.bubble.y, BUBBLE.width, BUBBLE.height);
          const colby = box(p.colby.x, p.colby.y, COLBY.width, COLBY.height);
          for (const r of [bubble, colby]) {
            expect(r.left).toBeGreaterThanOrEqual(0);
            expect(r.top).toBeGreaterThanOrEqual(0);
            expect(r.right).toBeLessThanOrEqual(screen.width);
            expect(r.bottom).toBeLessThanOrEqual(screen.height);
            expect(overlap(r, target)).toBe(false);
          }
          expect(overlap(bubble, colby)).toBe(false);
        }
      }
    }
  });

  it("se întoarce cu firele spre ținta din dreapta", () => {
    const screen = { width: 1280, height: 800 };
    expect(placeColby(box(100, 100, 46, 46), BUBBLE, screen).flipped).toBe(false);
    expect(placeColby(box(1100, 100, 46, 46), BUBBLE, screen).flipped).toBe(true);
  });
});
