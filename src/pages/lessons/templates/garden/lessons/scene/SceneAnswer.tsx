import SceneIcon from "./SceneIcon";

/** Răspunsul ales de elev */
export interface GivenAnswer {
  text: string;
  correct: boolean;
}

/** Verdictul, în capul bulei: rămâne cât citești explicația și lasă scena la vedere. */
export default function SceneAnswer({ text, correct }: GivenAnswer) {
  return (
    <div className={`scene-answer${correct ? "" : " is-wrong"}`}>
      <span className="scene-answer-mark">
        <SceneIcon name={correct ? "check" : "close"} />
      </span>
      <span className="scene-answer-word">{correct ? "Corect!" : "Nu e corect"}</span>
      <span className="scene-answer-given">Ai răspuns: „{text.replace(/\.$/, "")}”</span>
    </div>
  );
}
