export type LessonStatus = "done" | "next" | "open" | "locked";

/**
 * Până merge login-ul, toate mini-lecțiile sunt deschise, la circuite și în grădină.
 * `true` = se deblochează pe rând: într-un capitol poți începe doar prima mini-lecție neterminată.
 */
export const LESSONS_IN_ORDER = false;

export const STATUS_WORD: Record<LessonStatus, string> = {
  done: "terminată",
  next: "următoarea",
  open: "disponibilă",
  locked: "blocată",
};

/** „Următoarea” e prima neterminată; cele de după ea sunt deschise sau blocate, după `inOrder`. */
export function lessonStatuses(ids: string[], done: ReadonlySet<string>, inOrder = LESSONS_IN_ORDER): LessonStatus[] {
  const next = ids.findIndex((id) => !done.has(id));
  return ids.map((id, i) => (done.has(id) ? "done" : i === next ? "next" : inOrder ? "locked" : "open"));
}
