import { expect, test, vi } from "vitest";
import { COUNTIES } from "../../../../content/romania/counties";
import { levelsText, loadBorders, loadSchools, townsOf } from "../../../../content/romania/schools";
import { inCounty, influence, influences, levelOf, LEVELS, quizzesText } from "../influence";

const county = (code: string) => COUNTIES.find((c) => c.code === code)!;

// Primul test care citește școlile încarcă 42 de fișiere; cu tot restul testelor în paralel, durează.
vi.setConfig({ testTimeout: 20_000 });

test("harta are 41 de județe și Bucureștiul, fiecare cu contur", () => {
  expect(new Set(COUNTIES.map((c) => c.code)).size).toBe(42);
  for (const c of COUNTIES) expect(c.outline.length, c.name).toBeGreaterThanOrEqual(8);
  expect(COUNTIES.filter((c) => c.holes.length > 0).map((c) => c.code)).toEqual(["IF"]);
});

test("județele sunt la locul lor: Constanța în sud-est, Satu Mare în nord-vest", () => {
  const [east, west] = [county("CT").center, county("SM").center];
  expect(east[0]).toBeGreaterThan(west[0]);
  expect(east[1]).toBeLessThan(west[1]);
});

test("nivelurile vin repede la început și greu la final", () => {
  expect([0, 54, 150, 399, 400, 4999, 5000, 1e6].map((xp) => levelOf(xp).level)).toEqual([0, 1, 2, 2, 3, 5, 6, 6]);
  expect(levelOf(54).missing).toBe(96);
  expect(levelOf(5000).missing).toBeNull();
  const gaps = LEVELS.slice(1).map((from, i) => from - LEVELS[i]);
  expect(gaps).toEqual([...gaps].sort((a, b) => a - b));
});

test("lumina crește la fiecare meci, și între niveluri", () => {
  expect(influence(0)).toBe(0);
  expect(influence(275)).toBe(2.5);
  for (let xp = 0; xp < 5000; xp += 50) expect(influence(xp + 50)).toBeGreaterThan(influence(xp));
  expect(influence(1e6)).toBe(6);
  expect(influences({ CJ: 50 }).filter(Boolean)).toHaveLength(1);
});

test("Bucureștiul nu e și în Ilfov", () => {
  const [x, y] = county("B").center;
  expect(COUNTIES.filter((c) => inCounty(x, y, c)).map((c) => c.code)).toEqual(["B"]);
});

test("fiecare județ are școlile lui, în graniță, fără dubluri", async () => {
  const wrong: string[] = [];
  const ids = new Set<string>();
  let total = 0;
  for (const county of COUNTIES) {
    const schools = await loadSchools(county.code);
    expect(schools.length, county.name).toBeGreaterThan(90);
    for (const { id, name, levels, x, y } of schools) {
      if (!inCounty(x, y, county) || !/^p?g?l?$/.test(levels) || /@|\d{6}/.test(name)) wrong.push(`${name} (${county.name})`);
      ids.add(id);
      total++;
    }
  }
  expect(wrong).toEqual([]);
  expect(ids.size).toBe(total);
});

test("nivelurile unei școli se citesc pe românește", () => {
  expect(["p", "pg", "pgl"].map(levelsText)).toEqual(["Primar", "Primar și gimnaziu", "Primar, gimnaziu și liceu"]);
});

test("pe hartă se marchează orașele, iar la București sectoarele", async () => {
  expect(townsOf(await loadSchools("B")).map((t) => t.label).sort()).toEqual([1, 2, 3, 4, 5, 6].map((n) => `Sector ${n}`));
  expect(townsOf(await loadSchools("CJ")).map((t) => t.label)).toEqual(["Cluj-Napoca", "Dej", "Turda", "Gherla", "Câmpia Turzii", "Huedin"]);
  for (const { code, name } of COUNTIES) expect(townsOf(await loadSchools(code)).length, name).toBeGreaterThan(0);
});

test("contururile sunt ale orașelor marcate și le cuprind mijlocul", async () => {
  const without: string[] = [];
  for (const { code } of COUNTIES) {
    const [towns, borders] = await Promise.all([loadSchools(code).then(townsOf), loadBorders(code)]);
    expect(Object.keys(borders).filter((city) => !towns.some((t) => t.city === city)), code).toEqual([]);
    for (const { city, x, y } of towns) {
      if (!borders[city]) without.push(city);
      else expect(borders[city].some((ring) => {
        const xs = ring.filter((_, i) => i % 2 === 0);
        const ys = ring.filter((_, i) => i % 2 === 1);
        return x > Math.min(...xs) && x < Math.max(...xs) && y > Math.min(...ys) && y < Math.max(...ys);
      }), city).toBe(true);
    }
  }
  expect(without.sort()).toEqual(["Bistrița"]);
});

test("numărul de quizuri se citește pe românește", () => {
  expect([1, 2, 19, 20, 101].map(quizzesText)).toEqual(["1 quiz", "2 quizuri", "19 quizuri", "20 de quizuri", "101 quizuri"]);
});
