import { describe, expect, it } from "vitest";
import appSource from "../../App.tsx?raw";
import indexHtml from "../../../index.html?raw";
import { pageHtml } from "../pageHtml";
import { PRIVATE_PAGES, PUBLIC_PAGES, SITE_PAGES, documentTitle } from "../sitePages";

describe("paginile cu fișier propriu", () => {
  it("fiecare rută din App.tsx e trecută la publice sau la private", () => {
    const handledElsewhere = ["/", "*", "/proiecte", "/proba/*", "/proba/gradina", "/proba/harta", "/proba/poze/:name", "/lectii/capitol/*", "/lectii/:slug"];
    const routes = [...appSource.matchAll(/\bpath="([^"]+)"/g)]
      .map((m) => m[1])
      .filter((p) => !handledElsewhere.includes(p));
    expect(routes.length).toBeGreaterThan(10);
    expect([...PUBLIC_PAGES.map((p) => p.path), ...PRIVATE_PAGES].sort()).toEqual(routes.sort());
  });

  it("conține lecțiile și capitolele, fără dubluri sau adrese cu parametri", () => {
    const paths = SITE_PAGES.map((p) => p.path);
    expect(paths).toContain("/lectii/planta-tamagotchi");
    expect(paths).toContain("/lectii/capitol/biologie/plante");
    expect(new Set(paths).size).toBe(paths.length);
    for (const p of paths) expect(p).toMatch(/^(\/[a-z0-9-]+)+$/);
  });

  it("fiecare pagină are titlu și descriere proprii, cât încap în Google", () => {
    for (const p of SITE_PAGES) {
      expect(p.title, p.path).not.toBe("");
      expect(documentTitle(p.path).length, p.path).toBeLessThanOrEqual(60);
      expect(p.description.length, p.path).toBeGreaterThan(40);
      expect(p.description.length, p.path).toBeLessThanOrEqual(160);
    }
    expect(new Set(SITE_PAGES.map((p) => p.title)).size).toBe(SITE_PAGES.length);
    expect(new Set(SITE_PAGES.map((p) => p.description)).size).toBe(SITE_PAGES.length);
  });

  it("pune titlul și descrierea în HTML", () => {
    const html = pageHtml(indexHtml, { path: "/contact", title: "Contact", description: 'a "b" & $1' });
    expect(html).toContain("<title>Contact – ColabMe</title>");
    expect(html).toContain('content="a &quot;b&quot; &amp; $1"');
    expect(html.match(/name="description"/g)).toHaveLength(1);
  });

  it("titlul din tab: pagina cu sau fără bară la final, altfel ColabMe", () => {
    expect(documentTitle("/lectii/planta-tamagotchi/")).toBe("Fasolea – ColabMe");
    expect(documentTitle("/")).toBe("ColabMe");
    expect(documentTitle("/profil")).toBe("ColabMe");
  });
});
