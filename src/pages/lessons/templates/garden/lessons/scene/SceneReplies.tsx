/** Variantele de răspuns la întrebarea din bulă; eticheta spune că acum e rândul elevului. */
export default function SceneReplies({ options, onChoose, hint }: {
  options: readonly { text: string }[];
  onChoose: (index: number) => void;
  /** Răspunsul scos în evidență; un `tap` nou repornește animația */
  hint?: { index: number; tap: number };
}) {
  return (
    <div className="scene-replies" role="group" aria-label="Răspunsuri">
      <p className="scene-replies-label" aria-hidden="true">Răspunsul tău:</p>
      {options.map((o, i) => (
        <button
          key={i === hint?.index ? `${o.text}:${hint.tap}` : o.text}
          type="button"
          className={`scene-reply${i === hint?.index ? " is-hinted" : ""}`}
          onClick={() => onChoose(i)}
        >
          {o.text}
        </button>
      ))}
    </div>
  );
}
