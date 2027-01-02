import { lazy } from "react";
import { useNavigate } from "react-router-dom";
import { NotesLessonContext } from "./notes/useLessonNotes";
import SceneGuard from "./templates/circuit3d/SceneGuard";
import { exerciseExitUrl } from "./world/lastPlace";

const FreeCircuit = lazy(() => import("./templates/circuit3d/free/FreeCircuit"));

const SLUG = "circuitul-tau";

/** /lectii/circuitul-tau: nu e lecție din `lessons`, deci nu are „terminat” și nici XP. */
export default function FreeCircuitPage() {
  const navigate = useNavigate();
  const exit = () => navigate(exerciseExitUrl(SLUG));
  return (
    <section className="page lesson-page">
      <h1 className="lesson-page-title">Circuitul tău</h1>
      <NotesLessonContext value={{ id: SLUG, title: "Circuitul tău" }}>
        <SceneGuard onExit={exit}>
          <FreeCircuit onExit={exit} />
        </SceneGuard>
      </NotesLessonContext>
    </section>
  );
}
