import type { Bench } from "./benchLayout";
import type { Mark } from "./SpringBench";

/** Săgețile de lângă resort: lungimea e tot resortul, alungirea doar bucata de sub capătul resortului gol. `sum` = gol + alungire. */
export default function SpringMark({ mark, bench: { top }, needleY, emptyY }: { mark: Mark; bench: Bench; needleY: number; emptyY: number }) {
  const x = top.x - 27;
  const arrow = (kind: "length" | "stretch", name: string, from: number, to: number) => {
    const size = to - from;
    if (size < 4) return null;
    const tip = Math.min(6, size / 3);
    return (
      <g className={`mech-mark is-${kind}`}>
        <path d={`M${x} ${from}V${to}M${x - 5} ${from + tip}L${x} ${from}L${x + 5} ${from + tip}M${x - 5} ${to - tip}L${x} ${to}L${x + 5} ${to - tip}`} />
        <g transform={`translate(${x - 38} ${from + size / 2})`}>
          <rect x="-32" y="-11" width="64" height="22" rx="11" />
          <text dy="0.35em" textAnchor="middle">{name}</text>
        </g>
      </g>
    );
  };
  return (
    <g aria-hidden="true">
      {mark !== "length" && <g className="mech-mark is-stretch"><path d={`M${x - 8} ${emptyY}H${top.x + 42}`} className="mech-mark-empty" /></g>}
      {mark === "length" && arrow("length", "lungime", top.y, needleY)}
      {mark === "sum" && arrow("length", "gol", top.y, emptyY)}
      {mark !== "length" && arrow("stretch", "alungire", emptyY, needleY)}
    </g>
  );
}
