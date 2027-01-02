import { openExercises } from "../../../../content/lessonSelection";
import type { ExerciseInfo } from "../useExercises";
import type { LessonNode, Tree } from "./tree";

export type Status = "done" | "ready" | "wip" | "later";
export type Statuses = ReadonlyMap<string, Status>;

function statusOf({ lesson }: LessonNode, info: ExerciseInfo): Status {
  const exercises = openExercises(lesson, info.isOpen);
  if (exercises.length === 0) return lesson.wip ? "wip" : "later";
  return exercises.every((e) => info.isDone(e.slug, e.parts)) ? "done" : "ready";
}

export const readStatuses = (tree: Tree, info: ExerciseInfo): Statuses =>
  new Map([...tree.lessons.values()].map((l) => [l.key, statusOf(l, info)]));
