import { describe, expect, it } from "vitest";
import appSource from "../../App.tsx?raw";
import { PRIVATE_PAGES, PUBLIC_PAGES, staticPagePaths } from "../sitePages";

describe("paginile cu fișier propriu", () => {
  it("fiecare rută din App.tsx e trecută la publice sau la private", () => {
    const handledElsewhere = ["/", "*", "/proiecte", "/lectii/capitol/*", "/lectii/:slug"];
    const routes = [...appSource.matchAll(/\bpath="([^"]+)"/g)]
      .map((m) => m[1])
      .filter((p) => !handledElsewhere.includes(p));
    expect(routes.length).toBeGreaterThan(10);
    expect([...PUBLIC_PAGES, ...PRIVATE_PAGES].sort()).toEqual(routes.sort());
  });

  it("conține lecțiile și capitolele, fără dubluri sau adrese cu parametri", () => {
    const paths = staticPagePaths();
    expect(paths).toContain("/lectii/planta-tamagotchi");
    expect(paths).toContain("/lectii/capitol/biologie/plante");
    expect(new Set(paths).size).toBe(paths.length);
    for (const p of paths) expect(p).toMatch(/^(\/[a-z0-9-]+)+$/);
  });
});
