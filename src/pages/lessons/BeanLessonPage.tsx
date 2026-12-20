import { CHAPTER_FASOLE } from "../../content/garden/chapters";
import { useAuth } from "../../hooks/useAuth";
import GardenChapterView from "./templates/garden/lessons/GardenChapterView";

/**
 * Prototipul capitolului „Fasolea” (pasul 4 din docs/garden-lab-plan.md).
 * Rută doar pentru `npm run dev`. Până o legăm de lecția din baza de date,
 * progresul rămâne local (serverul nu cunoaște încă mini-lecțiile grădinii).
 */
export default function BeanLessonPage() {
  const { user } = useAuth();
  return (
    <section className="bean-lab">
      <header className="bean-lab-head">
        <h1>Lecții: fasole</h1>
        <p className="garden-muted">Prototip — capitolul de bază, deocamdată cu mini-lecția „Lumina”.</p>
      </header>
      <GardenChapterView chapter={CHAPTER_FASOLE} lessonId="dev-fasole" userId={user?.id ?? null} />
    </section>
  );
}
