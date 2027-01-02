import type { PracticeQuestion, PracticeResult } from "../../lib/live/protocol";
import Picture from "./scenes/Picture";
import SceneDeck from "./scenes/SceneDeck";

interface SoloQuestionProps {
  question: PracticeQuestion;
  answer: string | null;
  /** Vine după răspuns */
  result: Omit<PracticeResult, "lesson"> | null;
  canAnswer: boolean;
  onAnswer: (option: string) => void;
}

/** O întrebare fără adversar și fără cronometru. */
export default function SoloQuestion({ question, answer, result, canAnswer, onAnswer }: SoloQuestionProps) {
  const image = result?.image ?? question.image;
  // După răspuns rămân doar varianta aleasă și cea corectă, ca explicația să încapă pe telefon
  const shown = question.options.filter((o) => !result || o === answer || o === result.correctAnswer);
  return (
    <>
      <SceneDeck scenes={image ? [image] : []}>{image && <Picture image={image} />}</SceneDeck>
      <p className="game-question-text">{question.text}</p>
      <div className="game-options">
        {shown.map((option) => (
          <button
            key={option}
            type="button"
            className={`game-option ${option === result?.correctAnswer ? "correct" : ""} ${answer === option ? "selected" : ""}`}
            disabled={!canAnswer || answer !== null}
            onClick={() => onAnswer(option)}
          >
            {option}
          </button>
        ))}
      </div>
      <div role="status">
        {result && (
          <>
            <p className="round-verdict">{answer === result.correctAnswer ? "Corect!" : `Nu chiar. Răspunsul: ${result.correctAnswer}`}</p>
            {result.explanation && <p className="round-explanation">{result.explanation}</p>}
          </>
        )}
      </div>
    </>
  );
}
