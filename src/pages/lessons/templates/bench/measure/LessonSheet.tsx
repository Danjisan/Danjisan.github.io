import { useId, useRef, useState, type ReactNode } from "react";
import SceneIcon from "../../garden/lessons/scene/SceneIcon";
import { fileNameOf, saveSheet } from "./sheetImage";
import { toCheck } from "./table";
import type { Measures } from "./useMeasures";

/**
 * Fișa elevului, pe o pagină: ce a prezis, tabelul, graficul și concluzia lui. Se poate deschide oricând; verificarea apare
 * când tabelul e plin și spune unde să se uite din nou, nu răspunsul. Se poate salva ca imagine; nu se trimite nicăieri.
 */
export default function LessonSheet({ title, variant, onAnother, measures, names, predicted, heading = "Ce am măsurat", graph, ask, last, note, onRow, onClose }: {
  title: string;
  variant: number;
  /** Aceeași lecție, cu alte date */
  onAnother: () => void;
  measures: Measures;
  /** Ce a aflat despre fiecare rând, scris lângă numele lui: „fier” */
  names?: Partial<Record<string, string>>;
  /** Lipsește dacă prezicerile sunt chiar în tabel */
  predicted?: ReactNode;
  /** Titlul tabelului */
  heading?: string;
  graph?: ReactNode;
  /** Întrebarea la care răspunde concluzia */
  ask: string;
  /** Încă o întrebare, după concluzie */
  last?: ReactNode;
  /** Ce e simplificat în model */
  note: string;
  /** Înapoi la masă, la rândul ales */
  onRow: (id: string) => void;
  onClose: () => void;
}) {
  const askId = useId();
  const paperRef = useRef<HTMLDivElement>(null);
  const [saving, setSaving] = useState<"busy" | "saved" | "failed" | null>(null);
  const save = () => {
    setSaving("busy");
    saveSheet(paperRef.current!, fileNameOf(title, variant)).then(() => setSaving("saved"), () => setSaving("failed"));
  };
  const { columns, rows, entries, full, conclusion, conclude } = measures;
  const wrong = full ? toCheck(columns, rows, entries) : [];
  return (
    <div className="measure-sheet" role="dialog" aria-label={`Fișa: ${title}`}>
      <div ref={paperRef} className="measure-paper">
        <div className="measure-sheet-head">
          <button type="button" className="scene-round" aria-label="Înapoi la masă" autoFocus onClick={onClose}><SceneIcon name="close" /></button>
          <span>Varianta {variant}</span>
        </div>
        <h1>{title}</h1>
        {predicted && <><h2>Ce am prezis</h2><p>{predicted}</p></>}
        <h2>{heading}</h2>
        <table>
          <thead>
            <tr><th scope="col" aria-label="Rândul" />{columns.map(({ key, name, title: whole = name, unit }) => <th key={key} scope="col">{whole}{unit && <small>({unit})</small>}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <th scope="row"><button type="button" aria-label={`Lucrează la rândul ${row.tag}`} onClick={() => onRow(row.id)}>{row.tag}</button>{names?.[row.id] && <small>{names[row.id]}</small>}</th>
                {columns.map(({ key }) => {
                  const off = wrong.some((w) => w.row === row && w.column.key === key);
                  return <td key={key} className={off ? "is-off" : undefined}>{entries[row.id]?.[key] || "–"}{off && <b aria-label="de verificat"> ?</b>}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {!full && <p className="measure-hint">Atinge numele unui rând ca să lucrezi la el.</p>}
        {full && wrong.length === 0 && <p className="measure-good"><SceneIcon name="check" /> Totul se potrivește cu ce arată aparatele.</p>}
        {wrong.length > 0 && (
          <div className="measure-again">
            <p><strong>Mai uită-te o dată:</strong></p>
            <ul>
              {columns.filter(({ key }) => wrong.some((w) => w.column.key === key)).map(({ key, name, title: whole = name, help }) => (
                <li key={key}><strong>{whole}</strong> {wrong.filter((w) => w.column.key === key).map((w) => w.row.name).join(", ")}. {help}</li>
              ))}
            </ul>
          </div>
        )}
        {graph && <><h2>Graficul meu</h2>{graph}</>}
        <h2 id={askId}>Concluzia mea</h2>
        <p>{ask}</p>
        <textarea aria-labelledby={askId} rows={4} maxLength={600} value={conclusion} onChange={(e) => conclude(e.target.value)} />
        {/* În imagine, în locul casetei de scris, care nu arată tot textul */}
        <p className="measure-written">{conclusion}</p>
        {last}
        <p className="measure-note">{note}</p>
        <div className="measure-actions">
          <button type="button" className="scene-quiet" disabled={saving === "busy"} onClick={save}>Salvează fișa</button>
          {full && <button type="button" className="scene-quiet" onClick={onAnother}>Încearcă alte date</button>}
        </div>
        <p className="measure-hint" role="status">
          {saving === "saved" ? "Fișa e salvată ca imagine, la descărcări."
            : saving === "failed" ? "Browserul acesta nu poate face imaginea. Poți face o captură de ecran."
            : "Dacă închizi lecția, fișa se pierde. O poți salva ca imagine."}
        </p>
      </div>
    </div>
  );
}
