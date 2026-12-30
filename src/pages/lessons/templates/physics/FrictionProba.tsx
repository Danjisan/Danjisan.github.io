import { useNavigate } from "react-router-dom";
import { useVariant } from "../bench/measure/variant";
import FrictionLesson from "./FrictionLesson";
import { taskOf } from "./frictionModel";

/** „Frecarea”, cu varianta din link. Doar la `npm run dev`, la /proba/frecare. */
export default function FrictionProba({ onExit, onDone }: { onExit?: () => void; onDone?: () => void }) {
  const navigate = useNavigate();
  const { variant, another } = useVariant((now, next) => taskOf(now).weight !== taskOf(next).weight);
  // Altă variantă = lecția de la început
  return <FrictionLesson key={variant} variant={variant} another={another} onExit={onExit ?? (() => navigate("/proba"))} onDone={onDone} />;
}
