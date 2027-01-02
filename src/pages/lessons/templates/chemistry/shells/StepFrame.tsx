import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import BenchFrame from "../../bench/BenchFrame";
import type { Stage } from "../../bench/stage";
import "../chemistry.css";
import "./shells.css";

/** Cadrul celor trei pași: întrebarea lecției rămâne sus tot timpul. */
export default function StepFrame({ step, name, head, say, sheet, children }: {
  step: 1 | 2 | 3;
  name: string;
  head?: ReactNode;
  say: ReactNode;
  sheet?: ReactNode;
  children: (stage: Stage) => ReactNode;
}) {
  const navigate = useNavigate();
  return (
    <BenchFrame
      onExit={() => navigate("/proba")}
      color="#1f3b4d"
      dark
      head={<><p className="shells-goal"><strong>Cum afli locul unui element?</strong>Pasul {step} din 3: {name}</p>{head}</>}
      say={say}
      sheet={sheet}
    >
      {(stage) => <div className="shells">{children(stage)}</div>}
    </BenchFrame>
  );
}
