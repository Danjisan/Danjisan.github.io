import { describe, expect, it } from "vitest";
import { BRIDGES } from "../bridges";
import { CURRICULUM } from "../curriculum";
import { CHAPTER_FASOLE } from "../garden/chapters";
import { EXERCISES, findExercise } from "../exercises";
import {
  chapterIsReady,
  lessonKey,
  lessonOf,
  nearestReady,
  oldChapterUrl,
  readSelection,
  selectionUrl,
  slugOf,
  withSubject,
} from "../lessonSelection";

const all = () => true;
const read = (url: string) => readSelection(new URLSearchParams(url.split("?")[1]));
const chapters = CURRICULUM.flatMap((s) => s.grades.flatMap((g) => g.chapters));
const lessons = chapters.flatMap((c) => c.lessons);

describe("lista mare de lecții", () => {
  it("are toate lecțiile din programă, pe clasele fiecărei materii", () => {
    expect(chapters).toHaveLength(45);
    expect(lessons).toHaveLength(195);
    expect(CURRICULUM.map((s) => [s.id, ...s.grades.map((g) => g.grade)])).toEqual([
      ["biologie", 5, 6, 7, 8],
      ["fizica", 6, 7, 8],
      ["chimie", 7, 8],
    ]);
  });

  it("fiecare exercițiu apare undeva, iar lecțiile trimit doar la exerciții care există", () => {
    const used = lessons.flatMap((l) => l.exercises?.map((e) => e.slug) ?? []);
    for (const slug of used) expect(findExercise(slug), slug).toBeDefined();
    expect(new Set(used)).toEqual(new Set(EXERCISES.filter((e) => !e.builtIn).map((e) => e.slug)));
  });

  it("adresele nu se bat cap în cap", () => {
    for (const { chapters: list } of CURRICULUM.flatMap((s) => s.grades)) {
      expect(new Set(list.map((c) => c.id)).size).toBe(list.length);
      for (const c of list) {
        expect(c.id).toBe(slugOf(c.title));
        expect(new Set(c.lessons.map((l) => slugOf(l.title))).size, c.id).toBe(c.lessons.length);
      }
    }
  });
});

describe("alegerea din adresă", () => {
  it("se scrie și se citește la fel, până la lecția deschisă", () => {
    const url = "/lectii?mod=studiez&m=fizica&c=6&cap=interactiunea-si-fortele&l=masurarea-fortelor-dinamometrul";
    const s = read(url);
    expect(s.lesson?.title).toBe("Măsurarea forțelor. Dinamometrul");
    expect(selectionUrl(s)).toBe(url);
    expect(selectionUrl(read("/lectii?mod=experimentez&m=chimie"))).toBe("/lectii?mod=experimentez&m=chimie");
  });

  it("ține minte exercițiul deschis, dar numai dacă e al lecției", () => {
    const url = "/lectii?mod=studiez&m=fizica&c=6&cap=inertia&l=densitatea";
    expect(read(`${url}&e=densitatea`).exercise).toBe("densitatea");
    expect(selectionUrl(read(`${url}&e=densitatea`))).toBe(`${url}&e=densitatea`);
    expect(selectionUrl(read(`${url}&e=frecarea`))).toBe(url);
    expect(selectionUrl(lessonOf("densitatea")!)).toBe(`${url}&e=densitatea`);
  });

  it("ignoră ce nu există", () => {
    expect(selectionUrl(read("/lectii?m=chimie&c=5&cap=inertia"))).toBe("/lectii?mod=studiez&m=chimie");
    expect(selectionUrl(read("/lectii?m=muzica&c=6"))).toBe("/lectii?mod=studiez");
  });

  it("la altă materie păstrează clasa doar dacă se face acolo", () => {
    const [biologie, fizica, chimie] = CURRICULUM;
    const six = read("/lectii?m=fizica&c=6&cap=inertia");
    expect(selectionUrl(withSubject(six, biologie))).toBe("/lectii?mod=studiez&m=biologie&c=6");
    expect(selectionUrl(withSubject(six, chimie))).toBe("/lectii?mod=studiez&m=chimie");
    expect(withSubject(read("/lectii?m=biologie&c=5"), fizica).grade).toBeUndefined();
  });

  it("linkurile vechi ajung la un capitol cu exerciții sau măcar la materie", () => {
    expect(read("/lectii?vreau=fizica").subject?.id).toBe("fizica");
    for (const old of ["biologie/plante", "fizica/electricitate", "fizica/masa-densitatea", "fizica/forte/", "chimie/reactii-chimice"]) {
      const { chapter } = read(oldChapterUrl(old));
      expect(chapter && chapterIsReady(chapter, all), old).toBe(true);
    }
    expect(read(oldChapterUrl("biologie/microorganisme")).chapter?.id).toBe("grupe-de-vietuitoare");
    expect(oldChapterUrl("chimie/altceva")).toBe("/lectii?mod=studiez&m=chimie");
  });
});

describe("cel mai apropiat capitol cu exerciții", () => {
  const near = (url: string, isOpen: (slug: string) => boolean = all) => {
    const { subject, grade, chapter } = read(url);
    return nearestReady(subject!, grade!, chapter!, isOpen);
  };

  it("întâi din aceeași clasă, apoi din altă clasă", () => {
    expect(near("/lectii?m=fizica&c=6&cap=miscare-si-repaus")?.chapter.id).toBe("inertia");
    expect(near("/lectii?m=chimie&c=7&cap=ioni-si-molecule")?.chapter.id).toBe("tipuri-de-reactii");
  });

  it("nu trimite la exerciții nepublicate", () => {
    expect(near("/lectii?m=chimie&c=7&cap=ioni-si-molecule", () => false)).toBeUndefined();
  });
});

describe("harta", () => {
  it("punțile leagă lecții care există, din materii diferite", () => {
    const keys = new Set(
      CURRICULUM.flatMap((s) => s.grades.flatMap((g) => g.chapters.flatMap((c) => c.lessons.map((l) => lessonKey(s, g, l))))),
    );
    expect(keys.size).toBe(195);
    for (const { lessons: [a, b], idea } of BRIDGES) {
      expect(keys.has(a), idea).toBe(true);
      expect(keys.has(b), idea).toBe(true);
      expect(a.split("/")[0]).not.toBe(b.split("/")[0]);
    }
  });

  it("vederea stă în adresă și păstrează alegerea", () => {
    const url = "/lectii?mod=harta-lateral&m=fizica&c=6&cap=inertia&l=densitatea";
    expect(read(url)).toMatchObject({ mode: "front", lesson: { title: "Densitatea" } });
    expect(selectionUrl(read(url))).toBe(url);
  });
});

describe("exercițiile", () => {
  it("mini-lecțiile din listă există în capitolul fasolei, cu același titlu", () => {
    const real = Object.fromEntries(CHAPTER_FASOLE.lessons.map((l) => [l.id, l.title]));
    expect(findExercise("planta-tamagotchi")?.parts).toEqual(real);
    for (const e of lessons.flatMap((l) => l.exercises ?? []))
      for (const part of e.parts ?? []) expect(findExercise(e.slug)?.parts?.[part], part).toBeDefined();
  });

  it("„Ajută să știi” duce la exerciții care au o lecție", () => {
    for (const e of EXERCISES) for (const slug of e.helps ?? []) expect(lessonOf(slug), slug).toBeDefined();
  });
});
