import { useState } from "react";
import SceneDeck, { SceneSlot } from "./scenes/SceneDeck";

/**
 * O întrebare de probă, fără cont și fără cronometru, ca vizitatorul să vadă ce e un meci.
 * Răspunsul e în codul public, deci întrebarea nu trebuie să fie și în meciuri (`questions` din colabme-server).
 */
const SCENE = "/scena/frecare?greutate=4&prinde=0.3&apoi=gheata";
const QUESTION = {
  text: "Tragi un corp pe lemn. Ce se întâmplă cu frecarea dacă îl tragi la fel pe gheață?",
  before: "Un corp de 4 N tras pe lemn cu un dinamometru, care arată 1,2 N.",
  after: "Același corp tras pe gheață: dinamometrul arată doar 0,2 N.",
  options: ["Crește", "Scade mult", "Rămâne la fel", "Dispare de tot"],
  correct: "Scade mult",
  why: "Pe lemn trăgeai cu 1,2 N, pe gheață ajung 0,2 N. Frecarea e mică, dar nu dispare.",
};

interface TryQuestionProps {
  onAnswered: () => void;
}

export default function TryQuestion({ onAnswered }: TryQuestionProps) {
  const [answer, setAnswer] = useState<string | null>(null);
  const scene = answer === null
    ? { src: SCENE, alt: QUESTION.before }
    : { src: `${SCENE}&dupa=1`, alt: QUESTION.after };

  // După răspuns rămân doar varianta aleasă și cea corectă, ca explicația să încapă pe telefon
  const shown = QUESTION.options.filter((o) => answer === null || o === answer || o === QUESTION.correct);

  return (
    <div className="try-question">
      <SceneDeck scenes={[scene]}>
        <SceneSlot {...scene} />
      </SceneDeck>
      <p className="game-question-text">{QUESTION.text}</p>
      <div className="game-options">
        {shown.map((option) => (
          <button
            key={option}
            type="button"
            className={`game-option ${answer !== null && option === QUESTION.correct ? "correct" : ""} ${answer === option ? "selected" : ""}`}
            disabled={answer !== null}
            onClick={() => {
              setAnswer(option);
              onAnswered();
            }}
          >
            {option}
          </button>
        ))}
      </div>
      <div role="status">
        {answer !== null && (
          <>
            <p className="round-verdict">
              {answer === QUESTION.correct ? "Corect!" : `Nu chiar. Răspunsul: ${QUESTION.correct.toLowerCase()}.`}
            </p>
            <p className="round-explanation">{QUESTION.why}</p>
          </>
        )}
      </div>
    </div>
  );
}
