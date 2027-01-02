import {
  CURRICULUM,
  type CurriculumChapter,
  type CurriculumGrade,
  type CurriculumLesson,
  type CurriculumSubject,
} from "./curriculum.ts";

/** Ce e ales în Lumea Lecțiilor. Stă toată în adresă, ca să meargă „Înapoi” și linkurile trimise. */
export interface Selection {
  /** `map` = harta văzută de sus, `front` = aceeași hartă, din lateral */
  mode: "study" | "map" | "front" | "sandbox";
  subject?: CurriculumSubject;
  grade?: CurriculumGrade;
  chapter?: CurriculumChapter;
  lesson?: CurriculumLesson;
  /** Exercițiul cu previzualizarea deschisă, după `slug` */
  exercise?: string;
}

const MODES = { study: "studiez", map: "harta", front: "harta-lateral", sandbox: "experimentez" } as const;

/** „Măsurarea forțelor. Dinamometrul” → „masurarea-fortelor-dinamometrul” */
export function slugOf(title: string): string {
  return title
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Cheia unei lecții în toată lista: „fizica/6/densitatea” */
export function lessonKey(subject: CurriculumSubject, grade: CurriculumGrade, lesson: CurriculumLesson): string {
  return `${subject.id}/${grade.grade}/${slugOf(lesson.title)}`;
}

export function chapterKey(subject: CurriculumSubject, grade: CurriculumGrade, chapter: CurriculumChapter): string {
  return `${subject.id}/${grade.grade}/${chapter.id}`;
}

/** Ce nu se potrivește (o clasă fără materia aia, un capitol vechi) se ignoră, cu tot ce urmează după. */
export function readSelection(params: URLSearchParams): Selection {
  // „?vreau=fizica” era pagina cu exercițiile de fizică
  const subjectId = params.get("m") ?? (params.get("vreau") === "fizica" ? "fizica" : null);
  const subject = CURRICULUM.find((s) => s.id === subjectId);
  if (params.get("mod") === MODES.sandbox) return { mode: "sandbox", subject };
  const grade = subject?.grades.find((g) => String(g.grade) === params.get("c"));
  const chapter = grade?.chapters.find((c) => c.id === params.get("cap"));
  const lesson = chapter?.lessons.find((l) => slugOf(l.title) === params.get("l"));
  const mode = (["map", "front"] as const).find((m) => params.get("mod") === MODES[m]) ?? "study";
  const exercise = lesson?.exercises?.find((e) => e.slug === params.get("e"))?.slug;
  return { mode, subject, grade, chapter, lesson, exercise };
}

export function selectionUrl({ mode, subject, grade, chapter, lesson, exercise }: Selection): string {
  const params = new URLSearchParams();
  // Mereu cu un parametru: „/lectii” simplu înseamnă „du-mă unde am rămas”
  params.set("mod", MODES[mode]);
  if (subject) params.set("m", subject.id);
  if (grade) params.set("c", String(grade.grade));
  if (chapter) params.set("cap", chapter.id);
  if (lesson) params.set("l", slugOf(lesson.title));
  if (lesson && exercise) params.set("e", exercise);
  return `/lectii?${params}`;
}

/** Altă materie: clasa rămâne, dacă se face acolo; capitolul se alege din nou. */
export function withSubject(current: Selection, subject: CurriculumSubject): Selection {
  return {
    mode: "study",
    subject,
    grade: subject.grades.find((g) => g.grade === current.grade?.grade),
  };
}

/** Lecția la care ține un exercițiu; dacă sunt mai multe, prima. */
export function lessonOf(slug: string): Selection | undefined {
  for (const subject of CURRICULUM)
    for (const grade of subject.grades)
      for (const chapter of grade.chapters)
        for (const lesson of chapter.lessons)
          if (lesson.exercises?.some((e) => e.slug === slug)) return { mode: "study", subject, grade, chapter, lesson, exercise: slug };
}

type IsOpen = (slug: string) => boolean;

export function openExercises(lesson: CurriculumLesson, isOpen: IsOpen) {
  return (lesson.exercises ?? []).filter((e) => isOpen(e.slug));
}

/** Câte exerciții diferite se pot face acum într-un capitol */
export function countExercises(chapter: CurriculumChapter, isOpen: IsOpen): number {
  return new Set(chapter.lessons.flatMap((l) => openExercises(l, isOpen).map((e) => e.slug))).size;
}

export function chapterIsReady(chapter: CurriculumChapter, isOpen: IsOpen): boolean {
  return countExercises(chapter, isOpen) > 0;
}

export function exerciseCount(count: number): string {
  return count === 1 ? "1 exercițiu" : `${count} exerciții`;
}

/** Cel mai apropiat capitol cu exerciții: întâi în aceeași clasă, apoi în clasele vecine. */
export function nearestReady(
  subject: CurriculumSubject,
  grade: CurriculumGrade,
  chapter: CurriculumChapter,
  isOpen: IsOpen,
): { grade: CurriculumGrade; chapter: CurriculumChapter } | undefined {
  const from = grade.chapters.indexOf(chapter);
  return subject.grades
    .flatMap((g) => g.chapters.map((c, i) => ({ grade: g, chapter: c, far: Math.abs(g.grade - grade.grade) * 100 + Math.abs(i - from) })))
    .filter((x) => x.chapter !== chapter && chapterIsReady(x.chapter, isOpen))
    .sort((a, b) => a.far - b.far)[0];
}

/** Adresele vechi de capitole (/lectii/capitol/…), trimise sau salvate de cineva → capitolul de acum. */
const OLD_CHAPTERS: Record<string, string> = {
  "biologie/microorganisme": "m=biologie&c=5&cap=grupe-de-vietuitoare",
  "biologie/plante": "m=biologie&c=5&cap=vietuitoarele-in-mediul-lor",
  "fizica/electricitate": "m=fizica&c=6&cap=fenomene-electrice-si-magnetice",
  "fizica/masa-densitatea": "m=fizica&c=6&cap=inertia",
  "fizica/forte": "m=fizica&c=6&cap=interactiunea-si-fortele",
  "chimie/reactii-chimice": "m=chimie&c=8&cap=tipuri-de-reactii",
};

export function oldChapterUrl(path: string): string {
  const key = path.replace(/\/+$/, "");
  return selectionUrl(readSelection(new URLSearchParams(OLD_CHAPTERS[key] ?? `m=${key.split("/")[0]}`)));
}
