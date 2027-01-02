import { useState } from "react";
import SoloQuestion from "./SoloQuestion";

/**
 * O întrebare de probă, fără cont și fără cronometru, ca vizitatorul să vadă ce e un meci.
 * Răspunsul e în codul public, deci întrebarea nu trebuie să fie și în meciuri (`questions` din colabme-server).
 */
const SCENE = "/scena/frecare?greutate=4&prinde=0.3&apoi=gheata";
const QUESTION = {
  text: "Tragi un corp pe lemn. Ce se întâmplă cu frecarea dacă îl tragi la fel pe gheață?",
  options: ["Crește", "Scade mult", "Rămâne la fel", "Dispare de tot"],
  image: { src: SCENE, alt: "Un corp de 4 N tras pe lemn cu un dinamometru, care arată 1,2 N." },
};
const RESULT = {
  correctAnswer: "Scade mult",
  explanation: "Pe lemn trăgeai cu 1,2 N, pe gheață ajung 0,2 N. Frecarea e mică, dar nu dispare.",
  image: { src: `${SCENE}&dupa=1`, alt: "Același corp tras pe gheață: dinamometrul arată doar 0,2 N." },
};

export default function TryQuestion({ onAnswered }: { onAnswered: () => void }) {
  const [answer, setAnswer] = useState<string | null>(null);
  return (
    <div className="try-question">
      <SoloQuestion
        question={QUESTION}
        answer={answer}
        result={answer === null ? null : RESULT}
        canAnswer
        onAnswer={(option) => {
          setAnswer(option);
          onAnswered();
        }}
      />
    </div>
  );
}
