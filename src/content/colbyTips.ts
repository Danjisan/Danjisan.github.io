import { chapterIsReady, countExercises, openExercises, selectionUrl, type Selection } from "./lessonSelection";
import { CURRICULUM } from "./curriculum";
import { findExercise } from "./exercises";

/** Ce îți arată Colby: câteva lucruri pe rând, cu cât mai puține cuvinte. Se schimbă după unde ești și ce ți-a arătat deja. */
export interface Tip {
  text: string;
  /**
   * Spre ce arată: elementul cu `data-colby` egal cu numele ăsta. Al doilea e de rezervă, cât primul nu se vede.
   * Dacă nu e niciunul pe ecran, trece mai departe. Fără `at`, Colby stă sub butonul lui.
   */
  at?: string[];
  /** Un loc unde te poate duce */
  link?: { label: string; to: string };
  topic: Topic;
}

/** Un subiect se ține minte ca arătat; `intro` e salutul de la prima intrare */
export type Topic = "intro" | Place;
type Place = "pick" | "list" | "map" | "front" | "sandbox";

const INTRO: Tip[] = [
  { text: "Salut, eu sunt Colby!", at: ["colby"], topic: "intro" },
  { text: "Lumea Online: te întreci live.", at: ["online", "menu"], topic: "intro" },
  { text: "Listă sau hartă?", at: ["views"], topic: "intro" },
];

const PLACES: Record<Place, Omit<Tip, "topic">[]> = {
  pick: [
    { text: "Alege materia.", at: ["subject"] },
    { text: "Apoi clasa. Punct galben = are exerciții.", at: ["class"] },
  ],
  list: [
    { text: "Aici sunt exerciții. Apasă!", at: ["chapter"] },
    { text: "Alege lecția.", at: ["lesson"] },
    { text: "Alege exercițiul.", at: ["exercise"] },
    { text: "Și gata, începi!", at: ["go"] },
  ],
  map: [
    { text: "Apasă ca să te apropii.", at: ["map-name"] },
    { text: "Trage până la clasa ta.", at: ["years"] },
  ],
  front: [{ text: "Aceeași hartă, pe clase: a V-a e jos.", at: ["years"] }],
  sandbox: [{ text: "Alege și încearcă ce vrei.", at: ["experience"] }],
};
/** Clasa încă n-are nimic de făcut */
const EMPTY_LIST = [{ text: "Aici încă lucrăm. Caută un punct galben.", at: ["class"] }];

export function topicOf({ mode, subject, grade }: Selection): Place {
  if (mode !== "study") return mode;
  return subject && grade ? "list" : "pick";
}

export interface ColbyMemory {
  /** În a câta vizită ești; o vizită ține cât fila din browser */
  visits: number;
  told: Topic[];
}

/** Apare singur doar la prima intrare și la prima hartă; în rest așteaptă să-l chemi. */
export function comesAlone(memory: ColbyMemory, topic: Topic): boolean {
  return !memory.told.includes("intro") || (topic === "map" && !memory.told.includes("map"));
}

/** Are ceva nou de arătat aici */
export function hasNews(memory: ColbyMemory, topic: Topic): boolean {
  return !memory.told.includes("intro") || !memory.told.includes(topic);
}

export function tipsFor(memory: ColbyMemory, selection: Selection, info: ExerciseState): Tip[] {
  const topic = topicOf(selection);
  const empty = topic === "list" && !selection.grade!.chapters.some((c) => chapterIsReady(c, info.isOpen));
  const here = (empty ? EMPTY_LIST : PLACES[topic]).map((tip) => ({ ...tip, topic }));
  if (!memory.told.includes("intro")) return [...INTRO, ...here];
  const suggestion = memory.visits > 1 && memory.told.includes(topic) ? suggest(memory, selection, info) : undefined;
  return suggestion ? [{ ...suggestion, topic }, ...here] : here;
}

interface ExerciseState {
  isOpen: (slug: string) => boolean;
  isDone: (slug: string, parts?: string[]) => boolean;
}

/** La revenire: un exercițiu nefăcut, din clasa aleasă dacă are, altul la fiecare vizită */
function suggest({ visits }: ColbyMemory, { mode, subject, grade }: Selection, { isOpen, isDone }: ExerciseState): Omit<Tip, "topic"> | undefined {
  const view = mode === "sandbox" ? "study" : mode;
  const all = CURRICULUM.flatMap((s) => s.grades.flatMap((g) => g.chapters.filter((c) => countExercises(c, isOpen) > 0).flatMap((c) =>
    c.lessons.flatMap((l) => openExercises(l, isOpen).filter((e) => !isDone(e.slug, e.parts)).map((e) => ({
      slug: e.slug, subject: s, grade: g, to: selectionUrl({ mode: view, subject: s, grade: g, chapter: c, lesson: l, exercise: e.slug }),
    }))))));
  const here = [all.filter((e) => e.subject === subject && e.grade === grade), all.filter((e) => e.subject === subject), all].find((l) => l.length > 0);
  const pick = here?.[visits % here.length];
  const exercise = pick && findExercise(pick.slug);
  return exercise && { text: `Ai încercat „${exercise.title}”?`, link: { label: "Arată-mi", to: pick.to } };
}
