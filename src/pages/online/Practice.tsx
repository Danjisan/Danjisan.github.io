import { Link } from "react-router-dom";
import { QUIZ_CATEGORIES, type QuizCategory } from "../../lib/live/protocol";
import type { PracticeState } from "../../lib/live/useLobby";
import SoloQuestion from "./SoloQuestion";

interface PracticeProps {
  practice: PracticeState;
  online: boolean;
  /** Ai un quiz deschis: lecția se deschide alături, ca să nu se închidă quizul */
  waiting: boolean;
  onAsk: (category: QuizCategory | null) => void;
  onAnswer: (option: string) => void;
  onStop: () => void;
}

/** Exersezi singur, câte o întrebare: fără cronometru, fără adversar și fără XP. */
export default function Practice({ practice, online, waiting, onAsk, onAnswer, onStop }: PracticeProps) {
  const { category, phase, question, answer, result } = practice;
  const lesson = result?.lesson;
  const busy = phase === "loading" || phase === "checking";
  return (
    <section className="practice try-question" aria-label="Exersezi singur">
      <div className="practice-head">
        <select
          className="auth-select"
          aria-label="Categorie"
          value={category ?? ""}
          disabled={busy || !online}
          onChange={(e) => onAsk(QUIZ_CATEGORIES.find((c) => c === e.target.value) ?? null)}
        >
          <option value="">Toate categoriile</option>
          {QUIZ_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <button type="button" className="btn-secondary" onClick={onStop}>Gata</button>
      </div>

      {phase === "loading" && <p className="practice-note" role="status">Se alege o întrebare…</p>}
      {phase === "lost" && <p className="practice-note" role="status">{online ? "N-a mers de data asta. Încearcă altă întrebare." : "Ai pierdut conexiunea. Te reconectăm…"}</p>}
      {question && phase !== "lost" && (
        <SoloQuestion question={question} answer={answer} result={result} canAnswer={online && phase === "question"} onAnswer={onAnswer} />
      )}
      {lesson && (
        <p className="practice-lesson">
          <Link to={lesson.path} target={waiting ? "_blank" : undefined}>Vezi lecția „{lesson.title}”</Link>
        </p>
      )}
      {(phase === "result" || phase === "lost") && (
        <button type="button" className="btn-primary" disabled={!online} onClick={() => onAsk(category)}>
          {phase === "result" ? "Următoarea" : "Altă întrebare"}
        </button>
      )}
    </section>
  );
}
