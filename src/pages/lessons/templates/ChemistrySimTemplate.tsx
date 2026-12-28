import { lazy, Suspense, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { LESSONS_WORLD_URL } from "../../../content/lessonTree";
import { NotesLessonContext } from "../notes/useLessonNotes";
import type { TemplateProps } from "./types";

const SodiumExperiment = lazy(() => import("./chemistry/SodiumExperiment"));

/** Template `chemistry_sim`: experimentul cu sodiu și apă, pe tot ecranul. Lecția e gata când ajungi la atomi. */
export default function ChemistrySimTemplate({ lesson, userId, completed, onToggleComplete }: TemplateProps) {
  const navigate = useNavigate();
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
        <SodiumExperiment onExit={() => navigate(LESSONS_WORLD_URL)} onDone={onDone} />
      </Suspense>
    </NotesLessonContext>
  );
}
