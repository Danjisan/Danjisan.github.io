/** Jos, câteva variante din care elevul alege una, înainte să înceapă: prezicerea lui. */
export default function Picks<T extends string>({ label, options, onPick }: {
  label: string;
  options: { id: T; text: string }[];
  onPick: (id: T) => void;
}) {
  return (
    <div className="measure-foot">
      <div className="measure-picks" role="group" aria-label={label}>
        {options.map(({ id, text }) => <button key={id} type="button" aria-label={`Prezic: ${text}`} onClick={() => onPick(id)}>{text}</button>)}
      </div>
    </div>
  );
}
