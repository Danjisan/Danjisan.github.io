import { describe, expect, it, vi } from "vitest";
import { createNotesStore, notePlace, notesCount, parseNotes, type NoteRow } from "./lessonNotes";

const LAMP = { id: "c1-intrerupator", title: "Lampa" };
const PLACE = notePlace(LAMP, 1, 3, "search");

function setup(post: (rows: NoteRow[]) => Promise<void> = async () => {}) {
  const saved = new Map<string, string>();
  const storage = {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
  };
  let id = 0;
  const open = () => createNotesStore({ storage: () => storage, newId: () => `n${++id}`, device: () => "touch", post });
  return { open, store: open() };
}

describe("notițele din lecții", () => {
  it("spun unde erai", () => {
    expect(PLACE).toEqual({ lessonId: "c1-intrerupator", label: "Lampa, pasul 2 din 3", moment: "search" });
    expect(notePlace(LAMP, 3, 3, "camp").label).toBe("Lampa, la final");
    expect(notePlace(LAMP, 0, 0, "care").label).toBe("Lampa");
  });

  it("se numără corect în română", () => {
    expect([1, 2, 19, 20, 101, 120].map(notesCount)).toEqual([
      "o notiță", "2 notițe", "19 notițe", "20 de notițe", "101 notițe", "120 de notițe",
    ]);
  });

  it("rămân după refresh, iar cele goale nu se păstrează", () => {
    const { open, store } = setup();
    store.add(PLACE, "  nu văd firul \n");
    store.add(PLACE, "   ");
    expect(open().get().map((n) => n.text)).toEqual(["nu văd firul"]);
  });

  it("ignoră ce nu se poate citi din browser", () => {
    expect(parseNotes("{stricat")).toEqual([]);
    expect(parseNotes('{"a":1}')).toEqual([]);
    expect(parseNotes('[null, {"id":"x"}]')).toEqual([]);
  });

  it("merg și când browserul nu lasă stocarea", () => {
    const store = createNotesStore({
      storage: () => { throw new Error("blocat"); },
      newId: () => "a",
      device: () => "computer",
      post: async () => {},
    });
    store.add(PLACE, "salut");
    expect(store.get()).toHaveLength(1);
  });

  it("trimit doar textul, locul și tipul de dispozitiv, apoi dispar", async () => {
    const post = vi.fn(async (_rows: NoteRow[]) => {});
    const { store } = setup(post);
    store.add(PLACE, "nu văd firul");
    await store.send();
    expect(post.mock.calls).toEqual([[[
      { id: "n1", lesson_id: "c1-intrerupator", place: "Lampa, pasul 2 din 3", moment: "search", device: "touch", body: "nu văd firul" },
    ]]]);
    expect(store.get()).toEqual([]);
  });

  it("rămân dacă trimiterea nu reușește", async () => {
    const { store } = setup(async () => { throw new Error("offline"); });
    store.add(PLACE, "nu văd firul");
    await expect(store.send()).rejects.toThrow("offline");
    expect(store.get()).toHaveLength(1);
  });

  it("pleacă în grupuri de cel mult 20, iar ce scrii între timp rămâne", async () => {
    const sizes: number[] = [];
    const { store } = setup(async (rows) => {
      if (sizes.length === 0) store.add(PLACE, "scrisă între timp");
      sizes.push(rows.length);
    });
    for (let i = 0; i < 25; i++) store.add(PLACE, `nota ${i}`);
    await store.send();
    expect(sizes).toEqual([20, 5]);
    expect(store.get().map((n) => n.text)).toEqual(["scrisă între timp"]);
  });
});
