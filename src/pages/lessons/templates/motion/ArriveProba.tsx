import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useVariant } from "../bench/measure/variant";
import ArriveExercise from "./ArriveExercise";
import ArriveLesson from "./ArriveLesson";
import { exerciseOf, lessonOf, readLevel, type Level } from "./arriveModel";

/**
 * „Când ajunge?”: experiența, iar cu `nivel` în link, exercițiile (`?v=37&nivel=2`). La `npm run dev`, și la /proba/ajunge.
 */
export default function ArriveProba({ onExit, onDone }: { onExit?: () => void; onDone?: () => void }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const level = readLevel(params.get("nivel"));
  const { variant, another } = useVariant((now, next) => level
    ? exerciseOf(now, level).mover !== exerciseOf(next, level).mover
    : JSON.stringify(lessonOf(now)) !== JSON.stringify(lessonOf(next)));
  const [solved, setSolved] = useState(0);
  const setLevel = (to: Level | null) => setParams((now) => {
    const next = new URLSearchParams(now);
    if (to) next.set("nivel", String(to));
    else next.delete("nivel");
    return next;
  }, { replace: true });
  const exit = onExit ?? (() => navigate("/proba"));
  // Altă variantă sau alt nivel = de la început
  return level ? (
    <ArriveExercise
      key={`${variant}-${level}`}
      variant={variant}
      level={level}
      solved={solved}
      onSolved={() => setSolved((count) => count + 1)}
      onLevel={setLevel}
      another={another}
      onLesson={() => setLevel(null)}
      onExit={exit}
    />
  ) : <ArriveLesson key={variant} variant={variant} another={another} onPractice={() => setLevel(1)} onExit={exit} onDone={onDone} />;
}
