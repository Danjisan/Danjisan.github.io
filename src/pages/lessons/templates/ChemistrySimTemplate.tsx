import { lazy, Suspense, useCallback, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { lessonBackUrl } from "../../../content/lessonTree";
import type { LessonNavState } from "../LessonPage";
import { NotesLessonContext } from "../notes/useLessonNotes";
import type { TemplateProps } from "./types";

const SodiumExperiment = lazy(() => import("./chemistry/SodiumExperiment"));

/** Template `chemistry_sim`: experimentul cu sodiu și apă, pe tot ecranul. Lecția e gata când ajungi la atomi. */
export default function ChemistrySimTemplate({ lesson, userId, completed, onToggleComplete }: TemplateProps) {
  const navigate = useNavigate();
  const backTo = (useLocation().state as LessonNavState | null)?.backTo;
  /** `onToggleComplete` comută, deci îl chemăm cel mult o dată */
  const marked = useRef(false);
  const onDone = useCallback(() => {
    if (!userId || completed || marked.current) return;
    marked.current = true;
    onToggleComplete();
  }, [userId, completed, onToggleComplete]);
  return (
    <NotesLessonContext value={{ id: lesson.slug, title: lesson.title }}>
      <Suspense fallback={<p>Se pregătește laboratorul…</p>}>
        <SodiumExperiment onExit={() => navigate(backTo ?? lessonBackUrl(lesson.slug, lesson.category))} onDone={onDone} />
      </Suspense>
    </NotesLessonContext>
  );
}
