import { useState } from "react";
import "../../../../../styles/home-garden.css";
import CircuitEditorFrame from "../../circuit/components/CircuitEditorFrame";
import { dayOf } from "./homeGame";
import HomeBean from "./HomeBean";
import { loadHome } from "./homeStorage";
import { NotesLessonContext } from "../../../notes/useLessonNotes";

const HOME_NOTES = { id: "fasole-acasa", title: "Fasolea ta, în casă" };

/** Intrarea în „Grădina mea”: planta de acasă se deschide pe tot ecranul. */
export default function HomeGarden({ startOpen = false }: {
  /** Vine din intro, gata să planteze */
  startOpen?: boolean;
}) {
  const [open, setOpen] = useState<"saved" | "new" | null>(startOpen ? "saved" : null);
  const saved = open ? null : loadHome();
  const close = () => setOpen(null);
  return (
    <section className="garden-panel">
      <h2 className="garden-h2">Fasolea ta, în casă</h2>
      <p className="garden-muted">
        Pui un bob în ghiveci și ai grijă de el: îl uzi, îi cauți un loc bun și culegi păstăile. Planta crește de trei ori mai
        repede decât în realitate, dar poți grăbi timpul. Se păstrează doar pe acest dispozitiv.
      </p>
      <button type="button" className="auth-submit" onClick={() => setOpen("saved")}>
        {saved ? `Continuă · Ziua ${dayOf(Math.floor(saved.hour))}` : "Plantează un bob"}
      </button>
      {saved && (
        <>
          <button type="button" className="home-another" onClick={() => setOpen("new")}>
            Plantează alt bob
          </button>
          <p className="garden-muted">Planta de acum rămâne până termini de plantat. Apoi bobul nou îi ia locul.</p>
        </>
      )}
      {open && (
        <CircuitEditorFrame fullscreen onExitFullscreen={close}>
          <NotesLessonContext value={HOME_NOTES}>
            <HomeBean replant={open === "new"} onExit={close} />
          </NotesLessonContext>
        </CircuitEditorFrame>
      )}
    </section>
  );
}
