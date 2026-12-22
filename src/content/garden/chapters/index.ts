import { LESSON_APA } from "./fasole-apa";
import { LESSON_DETECTIV } from "./fasole-detectiv";
import { LESSON_FLORI } from "./fasole-flori";
import { LESSON_GERMINAREA } from "./fasole-germinarea";
import { LESSON_LUMINA } from "./fasole-lumina";
import { LESSON_SAMANTA } from "./fasole-samanta";
import { LESSON_SOLUL } from "./fasole-solul";
import type { GardenChapter } from "./types";

/** Capitolul de bază; celelalte mini-lecții din plan se adaugă pe rând, în ordinea lor. */
export const CHAPTER_FASOLE: GardenChapter = {
  id: "fasole",
  title: "Fasolea",
  intro: "Crești fasole în laborator și afli, pe rând, de ce are nevoie o plantă ca să crească.",
  lessons: [LESSON_SAMANTA, LESSON_GERMINAREA, LESSON_LUMINA, LESSON_APA, LESSON_SOLUL, LESSON_FLORI, LESSON_DETECTIV],
};
