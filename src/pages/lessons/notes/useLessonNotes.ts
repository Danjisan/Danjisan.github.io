import { createContext, useSyncExternalStore } from "react";
import { supabaseAnonKey, supabaseUrl } from "../../../lib/supabase";
import { createNotesStore, type NoteRow, type NotesLesson } from "./lessonNotes";

/** Lecția deschisă, pusă de harta capitolului. Fără ea, butonul de notițe nu apare. */
export const NotesLessonContext = createContext<NotesLesson | null>(null);

/** Direct, nu prin clientul Supabase: acela ar atașa și sesiunea contului, iar notițele sunt anonime. */
async function post(rows: NoteRow[]) {
  const response = await fetch(`${supabaseUrl}/rest/v1/rpc/send_lesson_feedback`, {
    method: "POST",
    headers: { apikey: supabaseAnonKey, "Content-Type": "application/json" },
    body: JSON.stringify({ p_notes: rows }),
  });
  if (!response.ok) throw new Error(`send_lesson_feedback: ${response.status}`);
}

export const notesStore = createNotesStore({
  storage: () => sessionStorage,
  newId: () => crypto.randomUUID(),
  device: () => (window.matchMedia("(pointer: coarse)").matches ? "touch" : "computer"),
  post,
});

/** Notițele scrise și netrimise încă */
export const useLessonNotes = () => useSyncExternalStore(notesStore.subscribe, notesStore.get);
