import { useNavigate } from "react-router-dom";
import { useVariant } from "../bench/measure/variant";
import DynamoLesson from "./DynamoLesson";
import { taskOf } from "./dynamoModel";

/** „Construiește un dinamometru”, cu varianta din link. Doar la `npm run dev`, la /proba/dinamometru. */
export default function DynamoProba({ onExit, onDone }: { onExit?: () => void; onDone?: () => void }) {
  const navigate = useNavigate();
  const { variant, another } = useVariant((now, next) => taskOf(now).weight !== taskOf(next).weight);
  // Altă variantă = lecția de la început
  return <DynamoLesson key={variant} variant={variant} another={another} onExit={onExit ?? (() => navigate("/proba"))} onDone={onDone} />;
}
