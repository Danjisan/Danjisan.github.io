import { NotebookPen } from "lucide-react";
import { useState } from "react";
import { GRADE_LABELS } from "../../../content/curriculum";
import type { Selection } from "../../../content/lessonSelection";
import type { NotePlace } from "../notes/lessonNotes";
import NotesDialog from "../notes/NotesDialog";

/** Ce era pe ecran când ai apăsat, ca să știm la ce se referă notița */
function placeOf({ mode, subject, grade, chapter, lesson }: Selection): NotePlace {
  const parts = ["Lumea Lecțiilor", mode === "sandbox" && "Experimentez", subject?.title, grade && GRADE_LABELS[grade.grade], chapter?.title, lesson?.title];
  return { lessonId: "lumea-lectiilor", label: parts.filter(Boolean).join(", "), moment: mode };
}

/** Rândul de jos din Lumea Lecțiilor: ne scrii direct, ca din lecții, nu prin formularul de pe /feedback. */
export default function WorldNote({ selection }: { selection: Selection }) {
  const [place, setPlace] = useState<NotePlace | null>(null);
  return (
    <p className="lessons-note">
      Lucrăm încă la lecții. Ceva nu merge sau nu e clar?{" "}
      {/* Aceeași iconiță ca pe butonul din lecții, ca să o recunoască acolo */}
      <button type="button" onClick={() => setPlace(placeOf(selection))}>
        <NotebookPen size={20} aria-hidden="true" />
        <span>Spune-ne</span>
      </button>
      {place && <NotesDialog place={place} onClose={() => setPlace(null)} />}
    </p>
  );
}
