/**
 * Notițele de feedback din lecții, separate de formularul de pe /feedback.
 * Stau în sessionStorage (dispar la închiderea tabului) până când omul le trimite.
 */

export const MAX_NOTE_LENGTH = 1000;
/** Cât primește serverul într-o cerere (send_lesson_feedback din colabme-server) */
const BATCH = 20;

/** Lecția în care ești */
export interface NotesLesson {
  id: string;
  title: string;
  /** Doar se privește (intro-ul): faptul că stai pe loc nu înseamnă că te-ai blocat */
  film?: boolean;
}

/** Unde erai când ai scris */
export interface NotePlace {
  lessonId: string;
  /** Ce vede și omul: „Lampa, pasul 2 din 3” */
  label: string;
  /** Momentul din pas, cum îl numește codul lecției */
  moment: string;
}

export interface LessonNote extends NotePlace {
  id: string;
  text: string;
}

/** `stepIndex` egal cu `stepCount` = ecranul de final; `stepCount` 0 = fără pași */
export function notePlace(lesson: NotesLesson, stepIndex: number, stepCount: number, moment: string): NotePlace {
  const step = stepCount === 0 ? "" : stepIndex < stepCount ? `, pasul ${stepIndex + 1} din ${stepCount}` : ", la final";
  return { lessonId: lesson.id, label: lesson.title + step, moment };
}

export const notesCount = (n: number) => (n === 1 ? "o notiță" : `${n} ${n % 100 >= 20 || (n > 0 && n % 100 === 0) ? "de " : ""}notițe`);

export function parseNotes(raw: string | null): LessonNote[] {
  try {
    const saved: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(saved)) return [];
    return saved.filter((n) => ["id", "lessonId", "label", "moment", "text"].every((key) => typeof n?.[key] === "string"));
  } catch {
    return [];
  }
}

/** Rândul trimis: doar ce scrie în fereastra de notițe, nimic despre cont. */
export const noteRow = (note: LessonNote, device: "touch" | "computer") => ({
  id: note.id,
  lesson_id: note.lessonId.slice(0, 80),
  place: note.label.slice(0, 200),
  moment: note.moment.slice(0, 80),
  device,
  body: note.text,
});

export type NoteRow = ReturnType<typeof noteRow>;

export interface NotesDeps {
  storage: () => Pick<Storage, "getItem" | "setItem">;
  newId: () => string;
  device: () => "touch" | "computer";
  /** Aruncă o eroare dacă serverul nu le-a primit */
  post: (rows: NoteRow[]) => Promise<void>;
}

const KEY = "colabme:lesson-notes";

export function createNotesStore({ storage, newId, device, post }: NotesDeps) {
  let notes: LessonNote[] = [];
  try {
    notes = parseNotes(storage().getItem(KEY));
  } catch {
    // fără sessionStorage notițele țin doar cât e pagina deschisă
  }
  const listeners = new Set<() => void>();

  function set(next: LessonNote[]) {
    notes = next;
    try {
      storage().setItem(KEY, JSON.stringify(notes));
    } catch {
      // la fel ca mai sus
    }
    listeners.forEach((listener) => listener());
  }

  return {
    get: () => notes,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    add(place: NotePlace, text: string) {
      const trimmed = text.trim().slice(0, MAX_NOTE_LENGTH);
      if (trimmed) set([...notes, { ...place, id: newId(), text: trimmed }]);
    },
    remove(id: string) {
      set(notes.filter((n) => n.id !== id));
    },
    /** Le trimite pe toate; cele care nu ajung rămân în listă. */
    async send() {
      const pending = notes;
      for (let i = 0; i < pending.length; i += BATCH) {
        const batch = pending.slice(i, i + BATCH);
        await post(batch.map((n) => noteRow(n, device())));
        const sent = new Set(batch.map((n) => n.id));
        set(notes.filter((n) => !sent.has(n.id)));
      }
    },
  };
}
