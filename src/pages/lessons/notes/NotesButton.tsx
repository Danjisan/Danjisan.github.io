import { useContext, useState } from "react";
import { NotebookPen } from "lucide-react";
import { notePlace, notesCount, type NotePlace } from "./lessonNotes";
import NotesDialog from "./NotesDialog";
import { NotesLessonContext, useLessonNotes } from "./useLessonNotes";
import { useNotesHint } from "./useNotesHint";

/** Butonul mic de lângă ieșirea din lecție: ne scrii ce ai observat, cu locul deja completat. */
export default function NotesButton({ className, stepIndex, stepCount, moment = "", hints = false }: {
  className: string;
  /** Egal cu `stepCount` pe ecranul de final; `stepCount` 0 = fără pași */
  stepIndex: number;
  stepCount: number;
  moment?: string;
  /** În lecțiile pe tot ecranul: o dată, îi arătăm că butonul există */
  hints?: boolean;
}) {
  const lesson = useContext(NotesLessonContext);
  const count = useLessonNotes().length;
  /** Locul din clipa în care ai apăsat: lecția poate merge mai departe cât scrii */
  const [place, setPlace] = useState<NotePlace | null>(null);
  const { hint, dismiss } = useNotesHint({
    enabled: hints && lesson !== null && !lesson.film,
    finished: stepCount > 0 && stepIndex >= stepCount,
  });
  if (!lesson) return null;
  return (
    <>
      <button
        type="button"
        className={`${className} notes-button`}
        aria-label={count ? `Notițe pentru ColabMe, ai ${notesCount(count)}` : "Notițe pentru ColabMe"}
        title="Notițe pentru ColabMe"
        onClick={() => {
          dismiss();
          setPlace(notePlace(lesson, stepIndex, stepCount, moment));
        }}
      >
        <NotebookPen size={20} aria-hidden="true" />
        {count > 0 && <span className="notes-button-count" aria-hidden="true">{count}</span>}
        {hint && <span className="notes-button-hint" aria-hidden="true">{hint}</span>}
      </button>
      {place && <NotesDialog place={place} onClose={() => setPlace(null)} />}
    </>
  );
}
