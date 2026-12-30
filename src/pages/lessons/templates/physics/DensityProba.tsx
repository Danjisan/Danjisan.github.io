import { useNavigate } from "react-router-dom";
import { useVariant } from "../bench/measure/variant";
import DensityLesson from "./DensityLesson";

/** „Din ce metal e fiecare corp?”, cu varianta din link. Doar la `npm run dev`, la /proba/densitate. */
export default function DensityProba({ onExit, onDone }: { onExit?: () => void; onDone?: () => void }) {
  const navigate = useNavigate();
  const { variant, another } = useVariant();
  // Altă variantă = lecția de la început
  return <DensityLesson key={variant} variant={variant} another={another} onExit={onExit ?? (() => navigate("/proba"))} onDone={onDone} />;
}
