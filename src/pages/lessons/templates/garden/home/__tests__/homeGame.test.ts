import { describe, expect, it } from "vitest";
import { LAST_HOUR, act, coldSpell, deathCause, harvestAt, newGame, nextAlert, plantAt, podsOf, signsOf, type HomeGame, type Sign } from "../homeGame";
import { parseHome } from "../homeStorage";
import { podKey, podKeys } from "../picking";

/** Un elev atent: face ceva doar când se oprește timpul. */
function grow(place: HomeGame["place"], seed: number, until: Sign, soil: HomeGame["soil"] = "neutru") {
  return tend(act(newGame(place, 1, seed, soil), { at: 0, kind: "water", ml: 400 }), 0, until);
}

function tend(game: HomeGame, hour: number, until?: Sign) {
  let stops = 0;
  const seen: Sign[] = [];
  for (;;) {
    const alert = nextAlert(game, hour);
    if (!alert) break;
    hour = alert.hour;
    stops++;
    seen.push(alert.sign);
    if (alert.sign === until || alert.sign === "dead") break;
    if (alert.sign === "wilt" || alert.sign === "dry") game = act(game, { at: hour, kind: "water", ml: 400 });
  }
  return { game, hour, stops, seen };
}

function waterEvery(hours: number, ml: number): HomeGame {
  let game = newGame("pervaz", 1, 5);
  for (let at = 0; at < LAST_HOUR; at += hours) game = act(game, { at, kind: "water", ml });
  return game;
}

describe("fasolea din casă", () => {
  it.each([5, 77, 1234])("cine răspunde la semne ajunge la boabe uscate (sămânța %i)", (seed) => {
    const { game, hour, stops, seen } = grow("pervaz", seed, "ripe");
    expect(seen).toEqual(expect.arrayContaining(["root", "sprout", "flower", "pod", "green", "ripe"]));
    expect(seen).not.toContain("dead");
    expect(harvestAt(game, hour)).toMatchObject({ dry: true });
    expect(harvestAt(game, hour)!.seeds).toBeGreaterThan(10);
    // Destul ca să ai grijă de ea, nu atât cât să devină o corvoadă
    expect(stops).toBeLessThan(45);
  });

  it.each(["acid", "bazic"] as const)("în pământ %s frunzele se îngălbenesc și face mai puține boabe", (soil) => {
    const good = grow("pervaz", 77, "ripe");
    const bad = grow("pervaz", 77, "ripe", soil);
    expect(good.seen).not.toContain("yellow");
    expect(bad.seen).toContain("yellow");
    expect(harvestAt(bad.game, bad.hour)!.seeds).toBeLessThan(0.8 * harvestAt(good.game, good.hour)!.seeds);
  });

  it("mutată în pământ bun, planta își revine", () => {
    const { game, hour } = grow("pervaz", 77, "yellow", "acid");
    const moved = tend(act(game, { at: hour, kind: "soil", soil: "neutru" }), hour, "ripe");
    expect(moved.seen).toContain("ripe");
    expect(signsOf(moved.game, hour + 480)).not.toContain("yellow");
  });

  it("păstăile desenate au cheile florilor care au legat", () => {
    const { game, hour } = grow("pervaz", 5, "ripe");
    const run = plantAt(game, hour);
    const keys = podKeys(run);
    expect(keys.length).toBeGreaterThan(3);
    expect(run.structure.blooms.map(podKey)).toEqual(expect.arrayContaining(keys));
  });

  it("păstăile desfăcute au împreună boabele numărate la cules", () => {
    const { game, hour } = grow("pervaz", 77, "ripe");
    expect(podsOf(game)).toEqual([]);
    const harvest = harvestAt(game, hour)!;
    const pods = podsOf({ ...game, harvest });
    expect(pods.reduce((sum, n) => sum + n, 0)).toBe(harvest.seeds);
    expect(pods.length).toBeLessThanOrEqual(harvest.pods);
  });

  it("un pahar în fiecare zi o îneacă", () => {
    const game = waterEvery(24, 200);
    expect(signsOf(game, LAST_HOUR)).toEqual(["dead"]);
    expect(deathCause(game, LAST_HOUR)).toBe("wet");
  });

  it("uitată după ce răsare, moare de sete", () => {
    const { game, hour } = grow("pervaz", 5, "sprout");
    expect(signsOf(game, hour + 20 * 24)).toEqual(["dead"]);
    expect(deathCause(game, hour + 20 * 24)).toBe("dry");
  });

  it("apa se vede în aceeași oră, iar farfuria golită scoate surplusul", () => {
    const start = newGame("pervaz", 1, 5);
    const wet = act(act(start, { at: 3, kind: "water", ml: 400 }), { at: 3, kind: "water", ml: 400 });
    expect(plantAt(wet, 3).plant.soilMoisture).toBeGreaterThan(plantAt(start, 3).plant.soilMoisture + 0.6);
    expect(signsOf(wet, 3)).toContain("puddle");
    expect(signsOf(act(wet, { at: 3, kind: "drain" }), 3)).not.toContain("puddle");
  });

  it("gerul răcește doar pervazul", () => {
    const game = newGame("pervaz", 1, 5);
    const at = coldSpell(game).from + 10;
    expect(signsOf(game, at)).toContain("cold");
    const moved = act(game, { at, kind: "move", place: "camera" });
    expect(signsOf(moved, at)).not.toContain("cold");
    expect(plantAt(moved, at).env.soilTempC - plantAt(game, at).env.soilTempC).toBeCloseTo(12);
    expect(plantAt(game, coldSpell(game).to).env.soilTempC).toBeGreaterThan(18);
  });

  it("o acțiune din trecut șterge ce a urmat", () => {
    const game = act(act(newGame("pervaz", 1, 5), { at: 50, kind: "water", ml: 100 }), { at: 20, kind: "drain" });
    expect(game.actions).toEqual([{ at: 20, kind: "drain" }]);
  });

  it("plantele salvate înainte de alegerea pământului rămân în pământ de grădină", () => {
    const { soil, ...old } = newGame("pervaz", 1, 5);
    expect(soil).toBe("neutru");
    expect(parseHome(JSON.stringify({ game: old, hour: 3, reached: 3 }))?.game.soil).toBe("neutru");
  });

  it("ce s-a salvat stricat nu se deschide", () => {
    const saved = { game: act(newGame("camera"), { at: 2, kind: "water", ml: 100 }), hour: 2.5, reached: 2 };
    expect(parseHome(JSON.stringify(saved))).toEqual(saved);
    for (const bad of [null, "", "{", "{}", JSON.stringify({ ...saved, hour: -1 }), JSON.stringify({ ...saved, game: {} })]) {
      expect(parseHome(bad)).toBeNull();
    }
  });
});
