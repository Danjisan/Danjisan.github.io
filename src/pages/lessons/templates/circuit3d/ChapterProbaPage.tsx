import { CHAPTER_01 } from "../../../../content/circuits/chapters/01-primul-circuit";
import CircuitChapter from "../circuit/components/CircuitChapter";

const LESSON = {
  id: "proba-capitol",
  slug: "proba-capitol",
  title: CHAPTER_01.title,
  description: "",
  category: "fizica",
  template_type: "circuit_electric",
  metadata: { chapter: CHAPTER_01.id },
};
const nothing = () => {};

/** Capitolul întreg, ca vizitator, fără baza de date: progresul rămâne în browser. Doar la `npm run dev`. */
export default function ChapterProbaPage() {
  return (
    <section className="page">
      <h1>{CHAPTER_01.title}</h1>
      <CircuitChapter chapter={CHAPTER_01} lesson={LESSON} userId={null} completed={false} onToggleComplete={nothing} markingDone={false} />
    </section>
  );
}
