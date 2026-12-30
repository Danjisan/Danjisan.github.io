import { useEffect, type ReactNode } from "react";
import SceneIcon from "../../garden/lessons/scene/SceneIcon";
import { keyFrom, type Key } from "./table";
import type { Measures } from "./useMeasures";

const KEYS: [key: Key, face: string, label?: string][] = [
  ["1", "1"], ["2", "2"], ["3", "3"], ["4", "4"], ["5", "5"], ["back", "⌫", "Șterge"],
  ["6", "6"], ["7", "7"], ["8", "8"], ["9", "9"], ["0", "0"], [",", ",", "Virgulă"],
];

/** Rândul la care lucrează elevul, jos, cu tastele lecției. Tabelul întreg e în fișă. */
export default function RowBar({ measures, pickers = {} }: {
  measures: Measures;
  /** Alt fel de a alege, pe coloană, în loc de butoane: de exemplu tabelul periodic */
  pickers?: Record<string, (choose: (text: string) => void) => ReactNode>;
}) {
  const { columns, row, entries, open, edit, press, choose, accept } = measures;
  const choices = columns.find(({ key }) => key === open)?.choices;
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const key = keyFrom(e.key);
      if (choices && e.key !== "Escape") return;
      if (key) press(key);
      else if (e.key === "Escape") edit(null);
      // Enter pe un buton îl apasă pe acela
      else if (e.key === "Enter" && !(e.target as HTMLElement).closest(".measure-keys")) accept();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  return (
    <div className="measure-foot">
      {choices && (open && pickers[open] ? pickers[open](choose) : (
        <div className="measure-picks" role="group" aria-label="Alege">
          {choices.map((text) => <button key={text} type="button" onClick={() => choose(text)}>{text}</button>)}
        </div>
      ))}
      {open && !choices && (
        <div className="measure-keys" role="group" aria-label="Taste">
          {KEYS.map(([key, face, label]) => (
            <button key={key} type="button" aria-label={label} onClick={() => press(key)}>{face}</button>
          ))}
        </div>
      )}
      <div className="measure-row" role="group" aria-label={`Rândul ${row.tag}`}>
        <strong className={`measure-tag${row.tag.length > 2 ? " is-word" : ""}`}>{row.tag}</strong>
        {columns.map(({ key, name, unit, once }) => {
          const text = entries[row.id]?.[key];
          return (
            <button key={key} type="button" className="measure-cell" aria-pressed={open === key} disabled={once && Boolean(text)} aria-label={`${name}${unit && `, în ${unit}`}, ${row.name}: ${text || "gol"}`} onClick={() => edit(open === key ? null : key)}>
              <small>{name}</small>
              <span>{text || (open === key && !choices ? "" : "…")}{open === key && !choices && <i aria-hidden="true" />}{unit && <em> {unit}</em>}</span>
            </button>
          );
        })}
        {open && !choices && <button type="button" className="measure-ok" aria-label="Gata cu căsuța" onClick={accept}><SceneIcon name="check" /></button>}
      </div>
    </div>
  );
}
