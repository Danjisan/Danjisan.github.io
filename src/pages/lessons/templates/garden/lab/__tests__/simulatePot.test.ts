import { describe, expect, it } from "vitest";
import { simulatePot, type PotTimeline } from "../potTimeline";

const pot = (): PotTimeline => ({
  id: "A",
  seed: 225,
  start: { place: "pervaz", soil: "neutru", watering: "normal" },
  changes: [
    { at: 200, water: true },
    { at: 36 * 24, watering: "low" },
    { at: 42 * 24 + 4, watering: "normal", soil: "acid" },
  ],
});

describe("simulatePot continuă de la ultima oră calculată", () => {
  it("pas cu pas dă exact același rezultat ca dintr-o bucată", () => {
    const stepped = pot();
    for (let hour = 0; hour < 60 * 24; hour += 7) simulatePot(stepped, hour);
    // Se oprește și chiar pe orele la care se schimbă ceva
    for (const hour of [36 * 24, 42 * 24 + 4, 60 * 24]) {
      const again = pot();
      simulatePot(again, hour - 1);
      expect(simulatePot(again, hour)).toEqual(simulatePot(pot(), hour));
    }
    expect(simulatePot(stepped, 60 * 24)).toEqual(simulatePot(pot(), 60 * 24));
  });

  it("derulat înapoi, arată din nou planta de atunci", () => {
    const p = pot();
    simulatePot(p, 60 * 24);
    expect(simulatePot(p, 20 * 24)).toEqual(simulatePot(pot(), 20 * 24));
  });
});
