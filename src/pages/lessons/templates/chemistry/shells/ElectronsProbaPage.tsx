import { useState } from "react";
import { useVariant } from "../../bench/measure/variant";
import BuildStep from "./BuildStep";
import CompareStep from "./CompareStep";
import GuessStep from "./GuessStep";

/** „Electronii pe straturi”: umpli tabelul periodic, compari coloanele, apoi găsești trei elemente după indicii. */
export default function ElectronsProbaPage() {
  const { variant, another } = useVariant();
  const [step, setStep] = useState<"build" | "compare" | "guess">("build");
  if (step === "build") return <BuildStep onDone={() => setStep("compare")} />;
  if (step === "compare") return <CompareStep onDone={() => setStep("guess")} />;
  // Alte date = alte trei elemente; tabelul nu se mai construiește o dată
  return <GuessStep key={variant} variant={variant} another={another} />;
}
