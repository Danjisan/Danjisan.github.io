import { useContext, useState } from "react";
import { NotebookPen } from "lucide-react";
import { notePlace, notesCount, type NotePlace } from "./lessonNotes";
import NotesDialog from "./NotesDialog";
import { NotesLessonContext, useLessonNotes } from "./useLessonNotes";

/** Butonul mic de lângă ieșirea din lecție: scrii pentru noi ce ai observat, cu locul deja completat. */
export default function NotesButton({ className, stepIndex, stepCount, moment = "" }: {
  className: string;
  /** Egal cu `stepCount` pe ecranul de final; `stepCount` 0 = fără pași */
  stepIndex: number;
  stepCount: number;
  moment?: string;
}) {
  const lesson = useContext(NotesLessonContext);
  const count = useLessonNotes().length;
  /** Locul din clipa în care ai apăsat: lecția poate merge mai departe cât scrii */
  const [place, setPlace] = useState<NotePlace | null>(null);
  if (!lesson) return null;
  return (
    <>
      <button
        type="button"
        className={`${className} notes-button`}
        aria-label={count ? `Notițe pentru noi, ai ${notesCount(count)}` : "Notițe pentru noi"}
        title="Notițe pentru noi"
        onClick={() => setPlace(notePlace(lesson, stepIndex, stepCount, moment))}
      >
        <NotebookPen size={20} aria-hidden="true" />
        {count > 0 && <span className="notes-button-count" aria-hidden="true">{count}</span>}
      </button>
      {place && <NotesDialog place={place} onClose={() => setPlace(null)} />}
    </>
  );
}
