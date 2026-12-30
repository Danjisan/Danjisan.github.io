import { useState } from "react";
import { numberOf } from "../bench/measure/table";
import { ro } from "../bench/stage";
import { constantOf, judgeConstant } from "./parcelTask";

/** Ultima întrebare din fișă: constanta elastică, din dreapta elevului. */
export default function ElasticConstant({ slope, stretch, text, onText }: {
  slope: number;
  /** Alungirea la 300 g, cum a scris-o elevul */
  stretch: string;
  text: string;
  onText: (text: string) => void;
}) {
  const [checked, setChecked] = useState(false);
  const answer = /^\d+([.,]\d+)?$/.test(text.trim()) ? numberOf(text.trim())! : null;
  const verdict = answer === null ? "other" : judgeConstant(answer, slope);
  return (
    <>
      <h2>Ultima întrebare: cât de tare e resortul?</h2>
      <p>Masa de 100 g îl trage cu 1 N (un newton), deci 300 g îl trag cu 3 N. În tabelul tău, 3 N l-au întins cu {stretch} cm.</p>
      <p><strong>Câți newtoni îl întind cu un singur centimetru?</strong> Împarte 3 la {stretch}.</p>
      <form className="mech-constant" onSubmit={(e) => {
        e.preventDefault();
        setChecked(text.trim() !== "");
      }}>
        <input inputMode="decimal" maxLength={6} aria-label="Constanta elastică, în N/cm" value={text} onChange={(e) => {
          onText(e.target.value);
          setChecked(false);
        }} />
        N/cm
        <button type="submit" className="mech-constant-check">Verifică</button>
      </form>
      <div role="status">
        {checked && (verdict === "good"
          ? <p className="measure-good">Da, {ro(constantOf(slope), 2)} N/cm. Se numește constanta elastică: la un resort mai tare, e mai mare.</p>
          : <p className="measure-again">{verdict === "inverse" ? <>Ai împărțit invers. Împarte 3 la {stretch}, nu {stretch} la 3.</> : <>Mai socotește o dată: 3 împărțit la {stretch}. Ajung două zecimale.</>}</p>)}
      </div>
    </>
  );
}
