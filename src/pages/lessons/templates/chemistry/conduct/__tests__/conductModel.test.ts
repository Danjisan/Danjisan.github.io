import { expect, it } from "vitest";
import { MAX_VARIANT } from "../../../bench/measure/variant";
import { currentThrough, lightWith, sampleOf, taskOf } from "../conductModel";

const tasks = Array.from({ length: MAX_VARIANT }, (_, i) => taskOf(i + 1));

it("conduc doar cuprul și apa cu sare; apa de la robinet, slab; praful alb, după ce e", () => {
  for (const powder of ["saltwater", "sugarwater"] as const) {
    const task = tasks.find((t) => t.powder === powder)!;
    const lights = Object.fromEntries(task.order.map((id) => [id, lightWith(id, task)]));
    expect(lights).toEqual({ copper: "bright", saltwater: "bright", tap: "faint", sulfur: "off", salt: "off", distilled: "off", sugarwater: "off", powder: powder === "saltwater" ? "bright" : "off" });
  }
});

it("curentul rămâne sub 20 mA, cât suportă LED-ul", () => {
  for (const id of tasks[0].order) expect(currentThrough(id, tasks[0])).toBeLessThan(20);
});

it("praful alb e sare cam în jumătate din variante și nu se trădează prin desen", () => {
  const salty = tasks.filter(({ powder }) => powder === "saltwater").length;
  expect(salty).toBeGreaterThan(400);
  expect(salty).toBeLessThan(600);
  const looks = (["saltwater", "sugarwater"] as const).map((powder) => {
    const { name, look, color } = sampleOf("powder", { order: [], powder });
    return { name, look, color };
  });
  expect(looks[0]).toEqual(looks[1]);
});
