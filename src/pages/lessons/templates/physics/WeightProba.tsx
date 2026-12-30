import { useNavigate } from "react-router-dom";
import { useVariant } from "../bench/measure/variant";
import WeightLesson from "./WeightLesson";
import { bodyOf } from "./weightModel";

/** „Masă și greutate”, cu varianta din link. Doar la `npm run dev`, la /proba/greutate. */
export default function WeightProba({ onExit, onDone }: { onExit?: () => void; onDone?: () => void }) {
  const navigate = useNavigate();
  const { variant, another } = useVariant((now, next) => bodyOf(now) !== bodyOf(next));
  // Altă variantă = lecția de la început
  return <WeightLesson key={variant} variant={variant} another={another} onExit={onExit ?? (() => navigate("/proba"))} onDone={onDone} />;
}
