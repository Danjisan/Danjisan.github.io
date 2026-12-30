import { describe, expect, it } from "vitest";
import { toCheck, type Entries } from "../../bench/measure/table";
import { ro } from "../../bench/stage";
import {
  COLUMNS, PARCEL_COLUMNS, ROW_IDS, bestSlope, compareParcel, constantOf, isMassGood, judgeConstant, judgeGuess, judgeLine, loadOf, parcelRows, rowFor, rowsOf,
  springIdOf, withZero,
} from "../parcelTask";
import { SPRINGS, SPRING_IDS, lengthOf } from "../springModel";

const A = SPRINGS.A;
const slopeOf = (id: keyof typeof SPRINGS) => SPRINGS[id].perNewton / 100;
const accepted = (real: number, own = real) => Array.from({ length: 500 }, (_, g) => g).filter((g) => isMassGood(g, real, own));
const ends = (all: number[]) => [all[0], all[all.length - 1]];

describe("varianta", () => {
  it("1, 2, 3 dau resorturile A, B, C, apoi de la capăt", () => {
    expect([1, 2, 3, 4, 999].map(springIdOf)).toEqual(["A", "B", "C", "A", "C"]);
  });
  it("masele fiecărui rând duc înapoi la el; 400 g nu are rând", () => {
    expect(ROW_IDS.map((id) => rowFor(loadOf(id)))).toEqual(ROW_IDS);
    expect(rowFor(["m200a", "m200b"])).toBeNull();
    expect(rowFor(["parcel"])).toBeNull();
  });
});

describe("tabelul", () => {
  const wrongIn = (entries: Entries, empty: number) => toCheck(COLUMNS, rowsOf(A, empty), withZero(entries)).map(({ row, column }) => `${row.id} ${column.key}`);
  it.each(SPRING_IDS)("citirile corecte trec la resortul %s, și scrise de elev", (id) => {
    const spring = SPRINGS[id];
    const entries = Object.fromEntries([0, 100, 200, 300].map((g, i) => [ROW_IDS[i], { length: ro(lengthOf(spring, g), 1), stretch: ro(lengthOf(spring, g) - spring.rest, 1) }]));
    expect(toCheck(COLUMNS, rowsOf(spring, spring.rest), entries)).toEqual([]);
  });
  it("acceptă 1 mm la lungime, nu 2", () => {
    expect(wrongIn({ 100: { length: "7,5" } }, 5.4)).toEqual([]);
    expect(wrongIn({ 100: { length: "7,6" } }, 5.4)).toEqual(["100 length"]);
  });
  it("lungimea scrisă ca alungire e de verificat, iar scăderea se judecă după citirile lui", () => {
    expect(wrongIn({ 200: { length: "9,4", stretch: "9,4" } }, 5.4)).toEqual(["200 stretch"]);
    expect(wrongIn({ gol: { length: "5,5" }, 200: { length: "9,4", stretch: "3,9" } }, 5.5)).toEqual([]);
  });
  it("la C, pachetul se citește 7,9 sau 8,0", () => {
    const off = (length: string, stretch: string) => toCheck(PARCEL_COLUMNS, parcelRows(SPRINGS.C, 4.8), { parcel: { length, stretch } }).length;
    expect([off("7,9", "3,1"), off("7,95", "3,15"), off("8,0", "3,2"), off("7,8", "3,0"), off("8,1", "3,3")]).toEqual([0, 0, 0, 1, 1]);
  });
});

describe("dreapta", () => {
  it("trece prin citirile corecte și se așază singură doar de aproape", () => {
    const best = bestSlope([0, 100, 200, 300].map((grams) => ({ grams, stretch: grams * slopeOf("A") })));
    expect(best).toBeCloseTo(0.02);
    expect(judgeLine(0.0205, best)).toBe("good");
    expect(judgeLine(0.022, best)).toBe("above");
    expect(judgeLine(0.018, best)).toBe("below");
  });
});

describe("prezicerea la 400 g", () => {
  const judge = (guess: number) => judgeGuess(guess, { empty: 5.4, at200: 9.4, at400: 13.4 });
  it("recunoaște cum a gândit elevul", () => {
    expect([13.4, 13.6, 18.8, 8, 12].map(judge)).toEqual(["right", "right", "doubled", "stretchOnly", "other"]);
  });
});

describe("masa pachetului", () => {
  it("agățat înainte de vreme, se compară doar cu masele măsurate", () => {
    expect(compareParcel(A, [])).toEqual({});
    expect(compareParcel(A, [100, 200])).toEqual({ over: 200 });
    expect(compareParcel(A, [100, 200, 300])).toEqual({ over: 200, under: 300 });
    expect(compareParcel(SPRINGS.C, [200])).toEqual({ under: 200 });
  });
  it("se acceptă la 5 g de cea adevărată", () => {
    expect(ends(accepted(250))).toEqual([245, 255]);
    expect(ends(accepted(350))).toEqual([345, 355]);
  });
  it("la C, orice între 145 și 155 g, fie că ai citit 7,9, fie 8,0", () => {
    for (const length of [7.9, 7.95, 8]) expect(ends(accepted(150, (length - 4.8) / slopeOf("C")))).toEqual([145, 155]);
  });
  it("o citire cu 1 mm greșită nu îi strică răspunsul luat corect din graficul lui", () => {
    const own = (10.4 - 4.7) / slopeOf("B");
    expect(isMassGood(Math.round(own), 350, own)).toBe(true);
    expect(isMassGood(370, 350, own)).toBe(false);
  });
});

describe("constanta elastică", () => {
  it("e 0,5, 0,625 și 0,476 N/cm", () => {
    expect(SPRING_IDS.map((id) => Number(constantOf(slopeOf(id)).toFixed(3)))).toEqual([0.5, 0.625, 0.476]);
  });
  it("acceptă rotunjirea și recunoaște împărțirea inversă", () => {
    expect(judgeConstant(0.6, slopeOf("B"))).toBe("good");
    expect(judgeConstant(0.63, slopeOf("B"))).toBe("good");
    expect(judgeConstant(0.48, slopeOf("C"))).toBe("good");
    expect(SPRING_IDS.map((id) => judgeConstant(SPRINGS[id].perNewton, slopeOf(id)))).toEqual(["inverse", "inverse", "inverse"]);
    expect(judgeConstant(50, slopeOf("A"))).toBe("other");
  });
});
