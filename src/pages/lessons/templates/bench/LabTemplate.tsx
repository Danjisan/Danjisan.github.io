import { Suspense, useCallback, useRef, type ComponentType } from "react";
import { useNavigate } from "react-router-dom";
import { LESSONS_WORLD_URL } from "../../../../content/lessonTree";
import { NotesLessonContext } from "../../notes/useLessonNotes";
import type { TemplateProps } from "../types";

/** O lecție pe masa de lucru, pe tot ecranul: ieșirea duce în Lumea Lecțiilor, iar `onDone` o marchează terminată. */
export default function LabTemplate({ Lab, lesson, userId, completed, onToggleComplete }: TemplateProps & {
  Lab: ComponentType<{ onExit?: () => void; onDone?: () => void }>;
}) {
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
      <Suspense fallback={<p>Se pregătește masa de lucru…</p>}>
        <Lab onExit={() => navigate(LESSONS_WORLD_URL)} onDone={onDone} />
      </Suspense>
    </NotesLessonContext>
  );
}
