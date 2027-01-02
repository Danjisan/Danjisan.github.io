import { useId, type ReactNode } from "react";
import { Link } from "react-router-dom";

export interface Choice {
  key: string;
  label: ReactNode;
  /** Numele întreg, când pe buton e prescurtat */
  name?: string;
  to: string;
  active: boolean;
  /** Are deja ceva de făcut: primește un punct */
  ready?: boolean;
}

/** Un rând de alegeri. Rămâne pe ecran și după ce alegi, ca să te poți răzgândi. */
export default function ChoiceRow({ label, question, choices, colby }: { label: string; /** Numele după care îl găsește Colby, ca să-l arate */ colby?: string; /** O întrebare întreagă: stă deasupra, nu lângă */ question?: boolean; choices: Choice[] }) {
  const id = useId();
  return (
    <div className={`choice-row ${question ? "question" : ""}`} role="group" aria-labelledby={id}>
      <span className="choice-label" id={id}>
        {label}
      </span>
      <div className="choice-options" data-colby={colby}>
        {choices.map((c) => (
          <Link
            key={c.key}
            className="choice"
            to={c.to}
            aria-current={c.active ? "true" : undefined}
            aria-label={c.name && `${c.name}${c.ready ? " (are exerciții)" : ""}`}
          >
            {c.label}
            {c.ready && <span className="choice-dot" aria-hidden="true" />}
          </Link>
        ))}
      </div>
    </div>
  );
}
