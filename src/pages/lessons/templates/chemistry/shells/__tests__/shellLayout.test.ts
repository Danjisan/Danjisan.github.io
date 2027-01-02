import { describe, expect, it } from "vitest";
import { STAGE, distance } from "../../../bench/stage";
import { ATOM, TABLE_TOP, WAITING, seatPlace, spotAt } from "../shellLayout";
import { SEATS } from "../shellModel";

const seats = SEATS.flatMap((n, shell) => Array.from({ length: n }, (_, seat) => ({ shell, at: seatPlace(ATOM, shell, seat) })));

describe("atomul mare", () => {
  it("încape în scenă, deasupra tabelului", () => {
    const outer = ATOM.radii[3] + ATOM.electron;
    expect(ATOM.center.x - outer).toBeGreaterThanOrEqual(0);
    expect(ATOM.center.x + outer).toBeLessThanOrEqual(STAGE.width);
    expect(ATOM.center.y - outer).toBeGreaterThanOrEqual(0);
    expect(ATOM.center.y + outer).toBeLessThanOrEqual(TABLE_TOP);
  });

  it("electronii nu se suprapun între ei și nici cu nucleul", () => {
    seats.forEach(({ at }, i) => {
      expect(distance(at, ATOM.center)).toBeGreaterThan(ATOM.nucleus + ATOM.electron);
      seats.slice(i + 1).forEach((other) => expect(distance(at, other.at)).toBeGreaterThan(2 * ATOM.electron));
    });
  });

  it("fiecare loc se prinde pe stratul lui, iar electronul care așteaptă e afară", () => {
    for (const { shell, at } of seats) expect(spotAt(ATOM, at)).toEqual({ on: "shell", shell });
    expect(spotAt(ATOM, ATOM.center)).toEqual({ on: "nucleus" });
    expect(spotAt(ATOM, WAITING)).toEqual({ on: "outside" });
    expect(WAITING.y + ATOM.electron).toBeLessThan(TABLE_TOP);
  });
});
