import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import "../../../styles/lesson-notes.css";
import { useBackToClose } from "../../../hooks/useBackToClose";
import { MAX_NOTE_LENGTH, type NotePlace } from "./lessonNotes";
import { notesStore, useLessonNotes } from "./useLessonNotes";

/** Fereastra cu notițe. Ce ai scris se păstrează oricum ai închide-o; pleacă la noi doar la „Trimite”. */
export default function NotesDialog({ place, onClose }: {
  /** Lipsește când o deschizi din afara lecției: atunci doar vezi și trimiți ce ai scris */
  place?: NotePlace;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const notes = useLessonNotes();
  const [text, setText] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "failed">("idle");

  const keep = () => {
    if (place) notesStore.add(place, text);
    setText("");
  };
  const close = () => {
    keep();
    onClose();
  };
  const send = async () => {
    keep();
    setStatus("sending");
    try {
      await notesStore.send();
      setStatus("sent");
    } catch {
      setStatus("failed");
    }
  };

  useBackToClose(true, close);

  // showModal aduce din browser: Escape, focus ținut în fereastră și fundal inert.
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    // Altfel focusul ajunge pe ✕, primul buton
    dialog?.querySelector("textarea")?.focus();
    return () => dialog?.close();
  }, []);

  const sent = status === "sent";
  return createPortal(
    <dialog
      ref={ref}
      className="notes-dialog"
      aria-labelledby="notes-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      // Altfel Escape ajunge la lecție și o închide și pe ea
      onKeyDown={(e) => e.key === "Escape" && e.stopPropagation()}
      onClick={(e) => {
        // Conținutul acoperă tot dialogul, deci un click direct pe el e pe fundal.
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="notes-dialog-body">
        <header className="notes-dialog-head">
          <h2 id="notes-dialog-title">{sent ? "Mulțumim!" : "Notițe pentru ColabMe"}</h2>
          <button type="button" className="notes-dialog-close" aria-label="Închide notițele" onClick={close}>✕</button>
        </header>

        {sent ? (
          <>
            <p role="status">Am primit ce ai scris. Ne ajută să facem lecțiile mai bune.</p>
            <div className="notes-dialog-actions">
              <button type="button" className="auth-submit" onClick={close}>{place ? "Înapoi la lecție" : "Închide"}</button>
            </div>
          </>
        ) : (
          <>
            {place && (
              <label className="notes-dialog-field">
                <span>Ce ai observat aici?</span>
                <small>{place.label}</small>
                <textarea
                  rows={4}
                  maxLength={MAX_NOTE_LENGTH}
                  value={text}
                  placeholder="Ce nu merge, ce nu e clar, ce ți-a plăcut…"
                  onChange={(e) => setText(e.target.value)}
                />
              </label>
            )}

            {notes.length > 0 && (
              <section>
                <h3>{place ? "Scrise mai devreme" : "Netrimise încă"}</h3>
                <ul className="notes-dialog-list">
                  {notes.map((note) => (
                    <li key={note.id}>
                      <div>
                        <small>{note.label}</small>
                        <p>{note.text}</p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Șterge notița: ${note.text.slice(0, 40)}`}
                        disabled={status === "sending"}
                        onClick={() => notesStore.remove(note.id)}
                      >
                        Șterge
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {status === "failed" && (
              <p className="notes-dialog-error" role="alert">Nu s-au trimis. Le-am păstrat aici, mai încearcă puțin mai târziu.</p>
            )}

            <div className="notes-dialog-actions">
              {place && (
                <button type="button" className="notes-dialog-keep" disabled={!text.trim()} onClick={close}>
                  Trimit mai târziu
                </button>
              )}
              <button
                type="button"
                className="auth-submit"
                disabled={status === "sending" || (!text.trim() && notes.length === 0)}
                onClick={() => void send()}
              >
                {status === "sending" ? "Se trimite…" : notes.length + (text.trim() ? 1 : 0) > 1 ? "Trimite-le pe toate" : "Trimite"}
              </button>
            </div>

            <p className="notes-dialog-privacy">
              Trimitem ce ai scris, locul din lecție de lângă fiecare notiță și dacă ești pe telefon sau pe calculator. Nu
              trimitem numele sau contul tău. Te rugăm să nu scrii date personale. Notițele netrimise se șterg când închizi
              pagina. <Link to="/privacy" target="_blank">Mai multe</Link>
            </p>
          </>
        )}
      </div>
    </dialog>,
    document.body,
  );
}
