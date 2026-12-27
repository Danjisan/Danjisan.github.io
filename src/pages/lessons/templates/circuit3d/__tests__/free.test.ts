import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { CircuitEdge, CircuitTerminalRef } from "../../circuit/types";
import { BOX, TABLE, bodyOf, footprint, freeSpot, heating, newBox, nextTurn, runFree, settleTurn, startTable, takeFrom, terminalsOf, type FreePart } from "../free/freeTable";
import { examine, isLantern, lampLight, looseEnd, makeLamp, mixBeam, readyMade } from "../free/mission";

/** „switch-1:b>resistor-1:a …” → fire */
const wires = (text: string): CircuitEdge[] => text.split(" ").map((w, i) => {
  const [from, to] = w.split(">").map((end) => {
    const [nodeId, terminal] = end.split(":");
    return { nodeId, terminal } as CircuitTerminalRef;
  });
  return { id: `w${i}`, from, to };
});
const table = (states: Record<string, Partial<FreePart>>) =>
  newBox().map((p, i) => (p.id in states ? { ...p, at: { x: i, z: 0 }, ...states[p.id] } : p));

describe("masa liberă", () => {
  it("două butoane unul după altul: se aprinde doar cu amândouă pornite", () => {
    const loop = wires("battery-1:+>switch-1:a switch-1:b>switch-2:a switch-2:b>resistor-1:a resistor-1:b>led-white-1:+ led-white-1:->battery-1:-");
    const lit = (a: boolean, b: boolean) =>
      runFree(table({ "battery-1": {}, "switch-1": { on: a }, "switch-2": { on: b }, "resistor-1": {}, "led-white-1": {} }), loop).ledOn.size;
    expect([lit(true, true), lit(true, false), lit(false, true)]).toEqual([1, 0, 0]);
  });

  it("întrerupătorul și potențiometrul merg împreună", () => {
    const loop = wires("battery-1:+>switch-1:a switch-1:b>pot-1:a pot-1:wiper>resistor-1:a resistor-1:b>led-red-1:+ led-red-1:->battery-1:-");
    const light = (on: boolean, amount: number) =>
      runFree(table({ "battery-1": {}, "switch-1": { on }, "pot-1": { amount }, "resistor-1": {}, "led-red-1": {} }), loop).readings.get("led-red-1")?.current_a ?? 0;
    expect(light(false, 1)).toBe(0);
    expect(light(true, 0.2)).toBeGreaterThan(0);
    expect(light(true, 1)).toBeGreaterThan(light(true, 0.2) * 3);
  });

  it("fără rezistor e prea mult curent, iar LED-ul ars nu mai luminează", () => {
    const bare = wires("battery-1:+>led-red-1:+ led-red-1:->battery-1:-");
    expect(runFree(table({ "battery-1": {}, "led-red-1": {} }), bare).ledOvercurrent.size).toBe(1);
    expect(runFree(table({ "battery-1": {}, "led-red-1": { burned: true } }), bare).ledOn.size).toBe(0);
  });

  it("două baterii: în serie dau mai mult, cap la cap nimic, iar fiecare își aprinde și singură LED-ul", () => {
    const states = { "battery-1": {}, "battery-2": {}, "resistor-1": {}, "led-white-1": {} };
    const run = (text: string) => runFree(table(states), wires(text));
    const current = (text: string) => run(text).readings.get("led-white-1")?.current_a ?? 0;
    const rest = "resistor-1:b>led-white-1:+";
    const one = current(`battery-1:+>resistor-1:a ${rest} led-white-1:->battery-1:-`);
    const other = current(`battery-2:+>resistor-1:a ${rest} led-white-1:->battery-2:-`);
    const series = current(`battery-1:+>resistor-1:a ${rest} led-white-1:->battery-2:- battery-2:+>battery-1:-`);
    const against = current(`battery-1:+>resistor-1:a ${rest} led-white-1:->battery-2:+ battery-2:->battery-1:-`);
    expect(one).toBeGreaterThan(0.01);
    expect(other).toBeCloseTo(one, 5);
    expect(series).toBeGreaterThan(one * 3);
    expect(against).toBeLessThan(1e-6);
    const side = current(`battery-1:+>resistor-1:a ${rest} led-white-1:->battery-1:- battery-1:+>battery-2:+ battery-1:->battery-2:-`);
    expect(side / one).toBeGreaterThan(0.99);
    expect(side / one).toBeLessThan(1.05);
    for (const id of ["battery-1", "battery-2"]) expect(run(`${id}:+>${id}:-`).shortCircuited).toBe(true);
    expect(run("battery-1:+>battery-2:- battery-2:+>battery-1:-").shortCircuited).toBe(true);
    expect(run("battery-1:+>battery-2:-").shortCircuited).toBe(false);
  });

  it("din cutie iese întâi piesa bună, apoi cea arsă, apoi nimic", () => {
    const box = newBox().map((p) => (p.id === "led-red-1" ? { ...p, burned: true } : p));
    expect(takeFrom(box, "led-red")?.id).toBe("led-red-2");
    const less = box.map((p) => (p.id === "led-red-2" ? { ...p, at: { x: 0, z: 0 } } : p));
    expect(takeFrom(less, "led-red")?.id).toBe("led-red-1");
    expect(takeFrom(less.map((p) => ({ ...p, at: { x: 0, z: 0 } })), "led-red")).toBeUndefined();
  });

  it("piesele nu se pun una peste alta, iar capetele se întorc cu ele", () => {
    const parts = table({ "battery-1": { at: { x: 0, z: 0 } } });
    const led = parts.find((p) => p.id === "led-red-1")!;
    const spot = freeSpot(led, { x: 0, z: 0 }, parts)!;
    expect(Math.abs(spot.z)).toBeGreaterThan(0.6);
    const [plus] = terminalsOf({ ...led, at: { x: 0, z: 0 }, turn: 1 });
    expect(plus.position.x).toBeCloseTo(0);
    expect(plus.position.z).toBeCloseTo(0.62);
  });

  it("piesele rotite liber se ating unde se văd și ocupă locul lor adevărat", () => {
    const parts = table({ "battery-1": { at: { x: 0, z: -1 }, turn: 0.5 } });
    const battery = parts[0];
    const { min, max, toLocal } = bodyOf(battery);
    const inside = (x: number, z: number) => {
      const p = new Vector3(x, 0.2, z).applyMatrix4(toLocal!);
      return p.x > min.x && p.x < max.x && p.z > min.z && p.z < max.z;
    };
    // La o optime de tură, + (stânga) urcă spre fundul mesei, iar − coboară spre elev.
    expect(inside(0.6, -0.4)).toBe(true);
    expect(inside(0.6, -1.6)).toBe(false);
    const [plus] = terminalsOf(battery);
    expect(plus.position.x).toBeLessThan(0);
    expect(plus.position.z).toBeLessThan(-1);
    // Colțul liber de lângă diagonală primește un LED, deși cade în pătratul din jurul bateriei.
    const led = parts.find((p) => p.id === "led-red-1")!;
    expect(freeSpot({ ...led, turn: 0.5 }, { x: 0.8, z: -1.8 }, parts)).toEqual({ x: expect.closeTo(0.8), z: expect.closeTo(-1.8) });
    expect([settleTurn(1.05), settleTurn(1.4), nextTurn(1), nextTurn(1.4)]).toEqual([1, 1.4, 2, 2]);
  });
});

describe("scurtcircuitul", () => {
  const hot = (text: string, states: Record<string, Partial<FreePart>>) => {
    const [parts, edges] = [table(states), wires(text)];
    return [...heating(parts, edges, runFree(parts, edges).wireCurrents).keys()];
  };
  const NINE = "battery-1:+>pot-1:a pot-1:wiper>battery-2:- battery-2:+>battery-1:-";
  const packs = { "battery-1": {}, "battery-2": {} };

  it("încinge bateriile, iar cu potențiometrul la maximum și pe el, care cedează primul", () => {
    expect(hot("battery-1:+>battery-1:-", { "battery-1": {} })).toEqual(["battery-1"]);
    expect(hot("battery-1:+>battery-2:- battery-2:+>battery-1:-", packs)).toEqual(["battery-1", "battery-2"]);
    const [parts, edges] = [table({ ...packs, "pot-1": { amount: 1 } }), wires(NINE)];
    const all = heating(parts, edges, runFree(parts, edges).wireCurrents);
    expect(all.size).toBe(3);
    expect(all.get("pot-1")).toBeLessThan(all.get("battery-1")!);
  });

  it("cu potențiometrul la mijloc sau cu o lanternă bună nu se încinge nimic", () => {
    expect(hot(NINE, { ...packs, "pot-1": { amount: 0.5 } })).toEqual([]);
    const { parts, edges } = readyMade();
    const on = parts.map((p) => ({ ...p, on: true, amount: 1 }));
    expect(heating(on, edges, runFree(on, edges).wireCurrents).size).toBe(0);
  });

  it("ce s-a stricat întrerupe drumul", () => {
    const run = (states: Record<string, Partial<FreePart>>) => runFree(table({ ...packs, "pot-1": { amount: 1 }, ...states }), wires(NINE));
    expect(run({}).shortCircuited).toBe(true);
    expect(run({ "pot-1": { amount: 1, burned: true } }).shortCircuited).toBe(false);
    expect(run({ "battery-2": { burned: true } }).shortCircuited).toBe(false);
  });

  it("masa golită pornește cu baterii bune, cât mai sunt", () => {
    const out = (...burned: string[]) => startTable(new Set(burned)).filter((p) => p.at).map((p) => p.id);
    expect([out(), out("battery-1"), out("battery-1", "battery-2")]).toEqual([["battery-1"], ["battery-2"], []]);
  });
});

describe("masa mare", () => {
  it("lasă piesele să stea departe, dar nu pe cutie și nu dincolo de margine", () => {
    const led = newBox().find((p) => p.id === "led-red-1")!;
    expect(freeSpot(led, { x: -3.8, z: -7.8 }, [])).toEqual({ x: expect.closeTo(-3.8), z: expect.closeTo(-7.8) });
    // Lângă cutie e loc.
    expect(freeSpot(led, { x: 4, z: 3 }, [])).toEqual({ x: expect.closeTo(4), z: expect.closeTo(3) });
    const { x, z } = footprint(led);
    const pushed = freeSpot(led, { x: 1, z: 2.4 }, [])!;
    expect(pushed.z + z).toBeLessThan(BOX.minZ);
    const edge = freeSpot(led, { x: 99, z: -99 }, [])!;
    expect(edge.x + x).toBeLessThanOrEqual(TABLE.x + 0.001);
    expect(edge.z - z).toBeGreaterThanOrEqual(TABLE.minZ - 0.001);
  });
});

describe("misiunea: ce știe să facă circuitul", () => {
  const circuit = (text: string, states: Record<string, Partial<FreePart>> = {}) => {
    const ids = [...new Set(text.split(/[ >]/).map((end) => end.split(":")[0]))];
    return { parts: table({ ...Object.fromEntries(ids.map((id) => [id, {}])), ...states }), edges: wires(text) };
  };
  const SIMPLE = "battery-1:+>switch-1:a switch-1:b>resistor-1:a resistor-1:b>led-red-1:+ led-red-1:->battery-1:-";

  it("lanterna simplă e gata, oricum ar sta întrerupătorul", () => {
    const v = examine(circuit(SIMPLE));
    expect(isLantern(v)).toBe(true);
    expect(v.can).toEqual({ both: false, dims: false, colors: false, series: false });
  });

  it("nu e gata dacă nu se stinge, dacă arde sau dacă LED-ul e invers", () => {
    expect(examine(circuit("battery-1:+>resistor-1:a resistor-1:b>led-red-1:+ led-red-1:->battery-1:-"))).toMatchObject({ lights: true, stops: false });
    expect(examine(circuit("battery-1:+>switch-1:a switch-1:b>led-red-1:+ led-red-1:->battery-1:-")).burns).toBe(true);
    // Potențiometrul singur apără LED-ul doar până îl dai la maximum.
    expect(examine(circuit("battery-1:+>switch-1:a switch-1:b>pot-1:a pot-1:wiper>led-red-1:+ led-red-1:->battery-1:-", { "pot-1": { amount: 0 } })).burns).toBe(true);
    expect(examine(circuit("battery-1:+>switch-1:a switch-1:b>resistor-1:a resistor-1:b>led-red-1:- led-red-1:+>battery-1:-"))).toMatchObject({ lights: false, reversed: true });
  });

  it("recunoaște provocările", () => {
    const both = examine(circuit("battery-1:+>switch-1:a switch-1:b>switch-2:a switch-2:b>resistor-1:a resistor-1:b>led-red-1:+ led-red-1:->battery-1:-"));
    expect([isLantern(both), both.can.both]).toEqual([true, true]);
    const either = examine(circuit(`${SIMPLE} battery-1:+>switch-2:a switch-2:b>resistor-1:a`));
    expect([isLantern(either), either.can.both]).toEqual([true, false]);
    expect(examine(readyMade()).can.dims).toBe(true);
    const colors = examine(circuit(`${SIMPLE} switch-1:b>resistor-2:a resistor-2:b>led-blue-1:+ led-blue-1:->battery-1:-`));
    expect([isLantern(colors), colors.can.colors]).toEqual([true, true]);
    const nine = "battery-1:+>switch-1:a switch-1:b>resistor-1:a led-red-1:->battery-2:- battery-2:+>battery-1:-";
    expect(examine(circuit(`${nine} resistor-1:b>led-red-1:+`)).burns).toBe(true);
    const safe = examine(circuit(`${nine} resistor-1:b>resistor-2:a resistor-2:b>led-red-1:+`));
    expect([isLantern(safe), safe.can.series]).toEqual([true, true]);
    expect(examine(circuit(`${SIMPLE} battery-1:+>battery-2:+ battery-1:->battery-2:-`)).can.series).toBe(false);
  });

  it("lanterna strânsă luminează după circuitul ei", () => {
    const lamp = makeLamp(readyMade());
    expect(lamp.buttons).toEqual(["switch-1"]);
    expect(lampLight(lamp, [], 1).level).toBe(0);
    expect(lampLight(lamp, ["switch-1"], 1).level).toBeCloseTo(1);
    expect(lampLight(lamp, ["switch-1"], 0.2).level).toBeLessThan(0.7);
    const either = makeLamp(circuit(`${SIMPLE} battery-1:+>switch-2:a switch-2:b>resistor-1:a`));
    expect(either.buttons).toEqual(["switch-1", "switch-2"]);
    expect(lampLight(either, ["switch-2"], 1).level).toBeCloseTo(1, 1);
  });

  it("roșu și verde dau galben", () => {
    const { light } = mixBeam([{ color: "red", current: 0.02 }, { color: "green", current: 0.02 }]);
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(light.slice(i, i + 2), 16));
    expect(Math.min(r, g)).toBeGreaterThan(200);
    expect(b).toBeLessThan(140);
  });

  it("arată capătul la care se oprește drumul", () => {
    const end = looseEnd(circuit("battery-1:+>switch-1:a switch-1:b>resistor-1:a"));
    expect(end && `${end.terminal.nodeId}:${end.terminal.terminal}`).toBe("battery-1:-");
  });
});
