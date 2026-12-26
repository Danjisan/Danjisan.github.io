import { useNavigate } from "react-router-dom";
import { CHAPTER_01 } from "../../../../../content/circuits/chapters/01-primul-circuit";
import { parseCircuitMetadata } from "../../circuit/parseMetadata";
import BatteryLesson from "./BatteryLesson";

const LESSON = CHAPTER_01.lessons.find((l) => l.id === "c1-bateria")!;
const METADATA = parseCircuitMetadata({});

/** Lecția singură, fără capitol și fără progres salvat. Doar la `npm run dev`. */
export default function BatteryLessonPage() {
  const navigate = useNavigate();
  return <BatteryLesson lesson={LESSON} number={1} metadata={METADATA} alreadyDone={false} onFinish={() => {}} onExit={() => navigate("/")} />;
}
