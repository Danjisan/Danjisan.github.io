import { describe, expect, it } from "vitest";
import { lessonStatuses } from "../lessonStatus";

describe("lessonStatuses", () => {
  const ids = ["a", "b", "c", "d"];

  it("toate lecțiile sunt deschise, iar prima neterminată e evidențiată", () => {
    expect(lessonStatuses(ids, new Set())).toEqual(["next", "open", "open", "open"]);
    expect(lessonStatuses(ids, new Set(["a", "c"]))).toEqual(["done", "next", "done", "open"]);
    expect(lessonStatuses(ids, new Set(ids))).toEqual(["done", "done", "done", "done"]);
  });

  it("pe rând: ce urmează după prima neterminată e blocat", () => {
    expect(lessonStatuses(ids, new Set(["a"]), true)).toEqual(["done", "next", "locked", "locked"]);
  });
});
