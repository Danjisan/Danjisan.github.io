import { describe, expect, it } from "vitest";
import { comesAlone, hasNews, tipsFor, topicOf, type ColbyMemory } from "../colbyTips";
import { readSelection } from "../lessonSelection";

const at = (query: string) => readSelection(new URLSearchParams(query));
const info = { isOpen: () => true, isDone: () => false };
const list = at("m=fizica&c=6");
const knows = (visits: number, ...told: ColbyMemory["told"]): ColbyMemory => ({ visits, told });

describe("Colby", () => {
  it("la prima intrare se prezintă singur și pomenește și Lumea Online", () => {
    expect(comesAlone(knows(1), topicOf(list))).toBe(true);
    const tips = tipsFor(knows(1), list, info);
    expect(tips[0].text).toContain("Colby");
    expect(tips.some((t) => t.at?.includes("online"))).toBe(true);
    expect(new Set(tips.map((t) => t.topic))).toEqual(new Set(["intro", "list"]));
  });

  it("spune puțin: arată, nu povestește", () => {
    for (const q of ["m=fizica", "m=fizica&c=6", "mod=harta", "mod=harta-lateral", "mod=experimentez"]) {
      for (const tip of tipsFor(knows(1), at(q), info)) expect(tip.text.length, tip.text).toBeLessThanOrEqual(42);
    }
  });

  it("într-o clasă fără exerciții te trimite la alta", () => {
    const tips = tipsFor(knows(1, "intro"), list, { ...info, isOpen: () => false });
    expect(tips.map((t) => t.at)).toEqual([["class"]]);
  });

  it("apoi vine singur doar la prima hartă; în rest îl chemi tu", () => {
    expect(comesAlone(knows(1, "intro"), "list")).toBe(false);
    expect(hasNews(knows(1, "intro"), "list")).toBe(true);
    expect(comesAlone(knows(1, "intro"), "map")).toBe(true);
    expect(comesAlone(knows(2, "intro", "map"), "map")).toBe(false);
  });

  it("vorbește despre locul în care ești", () => {
    expect(["m=fizica", "m=fizica&c=6", "mod=harta", "mod=harta-lateral", "mod=experimentez"].map((q) => topicOf(at(q)))).toEqual([
      "pick", "list", "map", "front", "sandbox",
    ]);
  });

  it("la revenire propune un exercițiu nefăcut din clasa aleasă", () => {
    const memory = knows(2, "intro", "list");
    const first = tipsFor(memory, list, info)[0];
    const there = at(first.link!.to.split("?")[1]);
    expect([there.subject?.id, there.grade?.grade]).toEqual(["fizica", 6]);
    expect(there.exercise).toBeDefined();
    expect(tipsFor({ ...memory, visits: 3 }, list, info)[0]).not.toEqual(first);
    // Totul făcut: rămân doar explicațiile
    expect(tipsFor(memory, list, { ...info, isDone: () => true })[0].link).toBeUndefined();
  });
});
