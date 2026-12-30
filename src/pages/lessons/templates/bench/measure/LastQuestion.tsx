import { useState, type ReactNode } from "react";

/** Ultima întrebare din fișă, cu câteva răspunsuri. Verdictul se vede și pe butonul ales, nu doar în text. */
export default function LastQuestion<T extends string>({ label, options, right, good, again, children }: {
  /** Pentru cititorul de ecran */
  label: string;
  options: Record<T, string>;
  right: T;
  good: ReactNode;
  /** Unde să se uite din nou */
  again: (picked: T) => ReactNode;
  /** Întrebarea */
  children: ReactNode;
}) {
  const [picked, setPicked] = useState<T | null>(null);
  return (
    <>
      <h2>Ultima întrebare</h2>
      <p>{children}</p>
      <div className="measure-last" role="group" aria-label={label} data-right={picked === right}>
        {(Object.keys(options) as T[]).map((key) => <button key={key} type="button" aria-pressed={picked === key} onClick={() => setPicked(key)}>{options[key]}</button>)}
      </div>
      <div role="status">
        {picked && (picked === right ? <p className="measure-good">{good}</p> : <p className="measure-again is-wrong">{again(picked)}</p>)}
      </div>
    </>
  );
}
