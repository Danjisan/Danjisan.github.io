import { describe, expect, it } from "vitest";
import { endOf, ticksTo } from "../measure/axis";
import { fileNameOf } from "../measure/sheetImage";
import { isFull, keyFrom, nextEmpty, toCheck, typed, type Column, type Key, type Row } from "../measure/table";
import { MAX_VARIANT, diceOf, drawVariant, readVariant } from "../measure/variant";

describe("varianta din link", () => {
  it("primește doar numere de la 1 la 999", () => {
    expect(["7", "037", "999"].map(readVariant)).toEqual([7, 37, 999]);
    expect([null, "", "0", "1000", "-3", "2.5", "abc"].map(readVariant)).toEqual(Array(7).fill(null));
  });

  it("trage alt număr decât cel de acum", () => {
    expect(drawVariant(null, () => 0)).toBe(1);
    expect(drawVariant(null, () => 0.9999)).toBe(MAX_VARIANT);
    expect(drawVariant(1, () => 0)).toBe(2);
    expect(drawVariant(MAX_VARIANT, () => 0.9999)).toBe(1);
  });

  it("același număr dă aceleași zaruri, iar toate valorile apar", () => {
    const roll = (variant: number) => Array.from({ length: 5 }, ((dice) => () => dice.between(1, 100))(diceOf(variant)));
    expect(roll(37)).toEqual(roll(37));
    expect(roll(37)).not.toEqual(roll(38));
    const firsts = Array.from({ length: MAX_VARIANT }, (_, i) => diceOf(i + 1).between(1, 6));
    for (let face = 1; face <= 6; face++) expect(firsts.filter((f) => f === face).length).toBeGreaterThan(100);
    expect(diceOf(5).shuffled([1, 2, 3, 4]).sort()).toEqual([1, 2, 3, 4]);
  });
});

describe("tastele", () => {
  const write = (...keys: Key[]) => keys.reduce(typed, "");
  it("scriu numere ca în manual", () => {
    expect(write("9", "3", ",", "6")).toBe("93,6");
    expect(write(",", "5")).toBe("0,5");
    expect(write("0", "7")).toBe("7");
    expect(write("1", ",", ",", "2", "3", "4")).toBe("1,23");
    expect(write("1", "2", "3", "4", "5")).toBe("1234");
    expect(write("1", ",", "back", "back", "back")).toBe("");
  });
  it("merg și de la tastatura calculatorului", () => {
    expect(["5", ".", ",", "Backspace", "a", "F5"].map(keyFrom)).toEqual(["5", ",", ",", "back", null, null]);
  });
});

describe("tabelul", () => {
  const columns: Column[] = ["a", "b"].map((key) => ({ key, name: key, unit: "", help: "", within: 0.1 }));
  // b e dublul lui a, socotit din ce a scris elevul
  const rows: Row[] = ["1", "2"].map((id) => ({ id, tag: id, name: id, expect: { a: () => 5, b: ({ a = NaN }) => a * 2 } }));

  it("e plin abia când toate căsuțele sunt scrise", () => {
    expect(isFull(columns, rows, { 1: { a: "5", b: "10" }, 2: { a: "5", b: "" } })).toBe(false);
    expect(isFull(columns, rows, { 1: { a: "5", b: "10" }, 2: { a: "5", b: "0" } })).toBe(true);
    expect(nextEmpty(columns, { a: "5", b: "" })).toBe("b");
  });

  it("o citire greșită nu strică și socoteala făcută corect din ea", () => {
    const wrong = toCheck(columns, rows, { 1: { a: "5,1", b: "10,2" }, 2: { a: "6", b: "12" } });
    expect(wrong.map(({ row, column }) => row.id + column.key)).toEqual(["2a"]);
  });

  it("verifică și observațiile alese; prezicerile nu se judecă", () => {
    const seen: Column[] = ["guess", "led"].map((key) => ({ key, name: key, unit: "", help: "", within: 0, choices: ["stins", "aprins"] }));
    const samples: Row[] = ["1", "2"].map((id) => ({ id, tag: id, name: id, expect: { led: () => "stins" } }));
    const wrong = toCheck(seen, samples, { 1: { guess: "aprins", led: "stins" }, 2: { guess: "stins", led: "aprins" } });
    expect(wrong.map(({ row, column }) => row.id + column.key)).toEqual(["2led"]);
  });

  it("nu judecă o socoteală căreia îi lipsesc cifrele", () => {
    expect(toCheck(columns, rows, { 1: { b: "3" } })).toEqual([]);
  });
});

describe("axele", () => {
  it.each([[20, 20], [200, 200], [226, 250], [1, 1], [0.3, 0.3], [58, 60]])("până la %d merg până la %d", (max, end) => {
    const ticks = ticksTo(max);
    expect(ticks[ticks.length - 1]).toBeCloseTo(end);
    expect(ticks.length).toBeLessThanOrEqual(7);
  });
  it("dreapta se oprește la marginea graficului", () => {
    expect(endOf(2, 10, 100)).toEqual({ x: 10, y: 20 });
    expect(endOf(20, 10, 100)).toEqual({ x: 5, y: 100 });
  });
});

it("numele fișierului nu are diacritice sau semne", () => {
  expect(fileNameOf("Cât cântărește pachetul?", 3)).toBe("fisa-cat-cantareste-pachetul-3.png");
});
