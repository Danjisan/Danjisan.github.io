import { useNavigate } from "react-router-dom";
import { useVariant } from "../bench/measure/variant";
import { springIdOf } from "./parcelTask";
import SpringLesson from "./SpringLesson";

/** „Cât cântărește pachetul?”, cu varianta din link. Pe site, în `SpringLabTemplate`; la `npm run dev`, și la /proba/resort. */
export default function SpringProbaPage({ onExit, onDone }: { onExit?: () => void; onDone?: () => void }) {
  const navigate = useNavigate();
  const { variant, another } = useVariant((now, next) => springIdOf(now) !== springIdOf(next));
  // Altă variantă = lecția de la început
  return <SpringLesson key={variant} variant={variant} another={another} onExit={onExit ?? (() => navigate("/proba"))} onDone={onDone} />;
}
