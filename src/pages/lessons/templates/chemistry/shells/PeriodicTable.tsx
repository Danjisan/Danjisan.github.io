import type { ReactNode } from "react";
import { GROUPS, groupText, placeOf } from "./elementTable";
import { ELEMENTS } from "./shellModel";

/** Tabelul periodic cu primele 20 de locuri. Golul din rândul 4 ține butonul pasului. */
export default function PeriodicTable({ shown, fresh, targets = [], onPick, action }: {
  /** Elementele care își arată simbolul */
  shown: (z: number) => boolean;
  /** Cel care tocmai și-a ocupat locul */
  fresh?: number;
  /** Cele pe care le ai de atins */
  targets?: number[];
  /** Lipsește = tabelul doar se privește. Cu `targets`, se ating doar ele. */
  onPick?: (z: number) => void;
  action?: ReactNode;
}) {
  return (
    <div className="periodic" role="group" aria-label="Tabelul periodic, primele 20 de elemente">
      {GROUPS.map(({ group, old }, i) => <span key={group} className="periodic-group" style={{ gridColumn: i + 2 }} aria-hidden="true">{group}<small>({old})</small></span>)}
      {[1, 2, 3, 4].map((period) => <span key={period} style={{ gridRow: period + 1, gridColumn: 1 }} aria-hidden="true">{period}</span>)}
      <p className="periodic-legend">Sus e grupa, în stânga e perioada.</p>
      {ELEMENTS.map(({ z, symbol, name }) => {
        const { group, period } = placeOf(z);
        const seen = shown(z);
        const target = targets.includes(z);
        return (
          <button
            key={z}
            type="button"
            className={`${seen ? "is-shown" : ""}${z === fresh ? " is-fresh" : ""}${target ? " is-target" : ""}`}
            style={{ gridRow: period + 1, gridColumn: GROUPS.findIndex((g) => g.group === group) + 2 }}
            aria-label={`Grupa ${groupText(group)}, perioada ${period}${seen ? `: ${name}` : ""}`}
            disabled={!onPick || (targets.length > 0 && !target)}
            onClick={() => onPick?.(z)}
          >
            {seen && symbol}
          </button>
        );
      })}
      <div className="periodic-action">{action}</div>
    </div>
  );
}
