import { seatPlace, type Layout } from "./shellLayout";
import { seatsOf } from "./shellModel";

/** Nucleul, straturile și electronii. Doar desen; se atinge ce e deasupra lui. */
export default function AtomDrawing({ layout, counts, symbol, charge, small = false, target = null, refused = null, marked = false }: {
  layout: Layout;
  /** Câți electroni sunt pe fiecare strat */
  counts: number[];
  symbol?: string;
  charge?: string;
  /** Pentru comparat: doar straturile cu electroni, fără numere */
  small?: boolean;
  /** Stratul spre care mergi */
  target?: number | null;
  /** Stratul care tocmai a refuzat un electron */
  refused?: number | null;
  /** Electronii de pe ultimul strat, scoși în evidență */
  marked?: boolean;
}) {
  const { center, radii, nucleus, electron } = layout;
  const last = counts.reduce((at, n, shell) => (n > 0 ? shell : at), -1);
  const look = (shell: number) => (shell === target ? " is-target" : shell === refused ? " is-refused" : counts[shell] ? "" : " is-empty");
  const drawn = small ? radii.slice(0, last + 1) : radii;
  return (
    <>
      <g transform={`translate(${center.x} ${center.y})`}>
        {drawn.map((r, shell) => <circle key={shell} r={r} className={`chem-shell${look(shell)}`} />).reverse()}
        {!small && drawn.map((r, shell) => <text key={shell} y={-r} dy="0.35em" className="shells-number">{shell + 1}</text>)}
        <circle r={nucleus} className="chem-nucleus" />
        {symbol && <text className="chem-charge" y={charge ? -nucleus * 0.24 : 0} dy="0.35em" fontSize={nucleus * 0.8}>{symbol}</text>}
        {charge && <text className="chem-charge" y={nucleus * 0.46} dy="0.35em" fontSize={nucleus * 0.6}>{charge}</text>}
      </g>
      {counts.flatMap((n, shell) => seatsOf(shell, n).map((seat) => {
        const { x, y } = seatPlace(layout, shell, seat);
        return (
          <g key={`${shell}-${seat}`} transform={`translate(${x} ${y})`}>
            <ElectronMark radius={electron} marked={marked && shell === last} />
          </g>
        );
      }))}
    </>
  );
}

export function ElectronMark({ radius, marked = false }: { radius: number; marked?: boolean }) {
  return (
    <g className="shells-electron">
      <circle r={radius} className={`chem-electron${marked ? " is-marked" : ""}`} />
      <path d={`M${-radius * 0.45} 0h${radius * 0.9}`} className="shells-minus" strokeWidth={radius * 0.25} />
    </g>
  );
}
