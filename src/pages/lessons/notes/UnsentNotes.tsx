import { useState } from "react";
import "../../../styles/lesson-notes.css";
import { notesCount } from "./lessonNotes";
import NotesDialog from "./NotesDialog";
import { useLessonNotes } from "./useLessonNotes";

/** După ce ieși din lecție: îți amintește de notițele netrimise. Lecția pe tot ecranul îl acoperă. */
export default function UnsentNotes() {
  const count = useLessonNotes().length;
  const [open, setOpen] = useState(false);
  /** Câte erau când ai spus „Mai târziu”; reapare la următoarea notiță */
  const [postponed, setPostponed] = useState(0);
  return (
    <>
      {count > postponed && (
        <aside className="notes-unsent" aria-label="Notițe netrimise">
          <p>Ai {notesCount(count)} pentru ColabMe.</p>
          <button type="button" className="notes-dialog-keep" onClick={() => setPostponed(count)}>Mai târziu</button>
          <button type="button" className="auth-submit" onClick={() => setOpen(true)}>Vezi și trimite</button>
        </aside>
      )}
      {open && <NotesDialog onClose={() => setOpen(false)} />}
    </>
  );
}
