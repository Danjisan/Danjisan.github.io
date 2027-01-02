import {
  CURRICULUM,
  type CurriculumChapter,
  type CurriculumGrade,
  type CurriculumLesson,
  type CurriculumSubject,
  type Grade,
  type SubjectId,
} from "../../../../content/curriculum";
import { chapterKey, lessonKey } from "../../../../content/lessonSelection";
import { PLACES } from "./places";

/**
 * Copacul lecțiilor, în unitățile hărții. De sus, anii sunt inele; din lateral, aceiași ani sunt pe înălțime.
 * Un loc din copac are mereu unghi (de sus), rază (anul) și poziție pe lățime (din lateral).
 */

export interface Point {
  x: number;
  y: number;
}

/** Cum se vede copacul acum */
export interface Frame {
  front: boolean;
  /** Până în ce clasă a crescut; între două clase, cât se mișcă slider-ul, nu e întreg */
  years: number;
  /** Din lateral: cât de înalt e un an. Pe telefon e mai înalt, ca să umple ecranul. */
  stretch: number;
}

export interface ChapterNode extends Point {
  key: string;
  subject: CurriculumSubject;
  grade: CurriculumGrade;
  chapter: CurriculumChapter;
  angle: number;
  across: number;
  /** Raza de la care începe și cea la care se termină ramura lui */
  start: number;
  end: number;
  from?: string;
  /** Din lateral, numele stau pe două înălțimi, ca să încapă unul lângă altul */
  low: boolean;
  lessons: LessonNode[];
}

export interface LessonNode extends Point {
  key: string;
  lesson: CurriculumLesson;
  chapter: ChapterNode;
  /** De unde pleacă rămurica ei */
  joint: Point;
}

export const GRADES: Grade[] = [5, 6, 7, 8];
/** Cât de groasă e fâșia unui an și unde începe fiecare */
export const YEAR_SIZE = 300;
export const YEAR_START: Record<Grade, number> = { 5: 170, 6: 470, 7: 770, 8: 1070 };

interface SubjectShape {
  color: string;
  /** Anul în care începe materia */
  from: Grade;
  /** Firul ei până în anul acela: unghiul și poziția pe lățime */
  angle: number;
  across: number;
  /** Unde stă numele ei, pe ani */
  nameAngles: number[];
  nameAcross: number[];
}

export const SHAPES: Record<SubjectId, SubjectShape> = {
  biologie: { color: "#86d98b", from: 5, angle: 0, across: 0, nameAngles: [118, 120, 150, 150], nameAcross: [0, -0.25, -0.34, -0.34] },
  fizica: { color: "#74b8ff", from: 6, angle: 285, across: 0.25, nameAngles: [285, 300, 270, 270], nameAcross: [0.25, 0.25, 0.34, 0.34] },
  chimie: { color: "#ff93b8", from: 7, angle: 30, across: 0, nameAngles: [30, 30, 30, 30], nameAcross: [0, 0, 0, 0] },
};

/** Spațiul unui an e al materiilor din anul acela: [unghi, unghi, poziție, poziție] */
type Share = [number, number, number, number];
const THREE: Partial<Record<SubjectId, Share>> = {
  biologie: [90, 210, -0.5, -0.17],
  fizica: [210, 330, 0.17, 0.5],
  chimie: [-30, 90, -0.16, 0.16],
};
export const SHARES: Record<Grade, Partial<Record<SubjectId, Share>>> = {
  5: { biologie: [0, 360, -0.5, 0.5] },
  6: { biologie: [30, 210, -0.5, -0.01], fizica: [210, 390, 0.01, 0.5] },
  7: THREE,
  8: THREE,
};

const clamp = (u: number, min = 0, max = 1) => Math.min(max, Math.max(min, u));
/** Pleacă și ajunge lin */
export const ease = (u: number) => {
  const v = clamp(u);
  return v * v * (3 - 2 * v);
};
const RADIANS = Math.PI / 180;
export const polar = (angle: number, radius: number): Point => ({
  x: Math.cos(angle * RADIANS) * radius,
  y: Math.sin(angle * RADIANS) * radius,
});
/** Valoarea pentru un an, și între doi ani */
const between = (values: number[], years: number) => {
  const at = clamp(years - 5, 0, 3);
  const i = Math.floor(at);
  return values[i] + ((values[i + 1] ?? values[i]) - values[i]) * (at - i);
};

/** Cât de strâns e copacul la bază, din lateral: se lărgește cu anii */
const narrowing = (radius: number) => 0.72 + 0.28 * ease((radius - 250) / 750);

const IS_PARENT = new Set(Object.values(PLACES).map((p) => p.from));

export type Tree = ReturnType<typeof growTree>;

export function growTree(frame: Frame) {
  const { front, years, stretch } = frame;
  const width = between([1150, 1750, 2250, 2250], years);
  const edge = YEAR_START[5] + YEAR_SIZE * (years - 4);

  const at = (angle: number, radius: number, across = 0): Point =>
    front ? { x: across * width * narrowing(radius), y: -radius * stretch } : polar(angle, radius);

  /** Cât a apărut un an sau o materie, de la 0 la 1 */
  const shown = (from: number) => clamp(years - from + 1);
  /** De aici se ramifică materia */
  const split = (id: SubjectId) => (SHAPES[id].from === 5 ? 0 : YEAR_START[SHAPES[id].from] + 4);
  const tip = (id: SubjectId) => Math.min(split(id), edge + 4);

  const nameAt = (id: SubjectId): Point => {
    const { from, nameAngles, nameAcross } = SHAPES[id];
    const first = years < 5.5 ? 290 : (YEAR_START[5] + edge) / 2 + 40;
    return at(between(nameAngles, years), from === 5 ? first : (split(id) + edge) / 2, between(nameAcross, years));
  };

  const chapters = new Map<string, ChapterNode>();
  const lessons = new Map<string, LessonNode>();
  for (const subject of CURRICULUM) {
    for (const grade of subject.grades) {
      const year = YEAR_START[grade.grade];
      /** Primul an al materiei are nevoie de loc, ca ramurile să se desfacă */
      const first = SHAPES[subject.id].from === grade.grade && grade.grade > 5;
      const row = grade.chapters.map((c) => PLACES[chapterKey(subject, grade, c)].across);
      for (const chapter of grade.chapters) {
        const key = chapterKey(subject, grade, chapter);
        const { angle, across, from } = PLACES[key];
        const start = year + (first ? 135 : 42);
        const grows = IS_PARENT.has(key);
        const room = first ? (grows ? 66 : 118) : grows ? 138 : 212;
        const step = Math.min(44, room / Math.max(1, chapter.lessons.length - 1));
        const end = grows ? year + (first ? 228 : 212) : start + 10 + (chapter.lessons.length - 1) * step;
        const spread = front
          ? grade.grade === 5 ? 1 + (1.6 * (width - 900)) / 1350 : subject.id === "biologie" ? 1.1 : 0.72
          : grade.grade === 5 ? 2.3 : grade.grade === 6 ? 1.35 : 1;
        const node: ChapterNode = {
          ...at(angle, start, across),
          key, subject, grade, chapter, angle, across, start, end, from,
          low: front && row.filter((other) => other < across).length % 2 === 1,
          lessons: [],
        };
        chapters.set(key, node);
        chapter.lessons.forEach((lesson, i) => {
          const radius = start + 26 + i * step;
          const away = (i % 2 ? 1 : -1) * (30 + (i % 4 > 1 ? 16 : 0)) * spread;
          const stem = at(angle, radius, across);
          const aside = front ? { x: away, y: 0 } : polar(angle + 90, away);
          const leaf: LessonNode = {
            x: stem.x + aside.x,
            y: stem.y + aside.y,
            key: lessonKey(subject, grade, lesson),
            lesson,
            chapter: node,
            joint: at(angle, radius - 16, across),
          };
          node.lessons.push(leaf);
          lessons.set(leaf.key, leaf);
        });
      }
    }
  }

  return { ...frame, width, edge, at, shown, split, tip, nameAt, chapters, lessons };
}

/** Mijlocul capitolului: pe el se apropie harta când îl alegi */
export const middleOf = (tree: Tree, c: ChapterNode) => tree.at(c.angle, c.start + 90, c.across);

/** Se vede la clasa aleasă */
export const isShown = (node: ChapterNode | LessonNode, year: number) =>
  ("grade" in node ? node : node.chapter).grade.grade <= year;
