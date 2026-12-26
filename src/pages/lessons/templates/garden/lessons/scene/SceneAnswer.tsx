import SceneIcon from "./SceneIcon";

/** Răspunsul ales rămâne pe ecran cât citești explicația. */
export default function SceneAnswer({ text, correct }: { text: string; correct: boolean }) {
  return (
    <p className={`scene-answer${correct ? "" : " is-wrong"}`}>
      <span className="scene-sr">Răspunsul tău{correct ? ", corect" : ", greșit"}:</span>
      {text}
      <SceneIcon name={correct ? "check" : "close"} />
    </p>
  );
}
