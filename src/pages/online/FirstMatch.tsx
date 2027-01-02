import type { ReactNode } from "react";
import "./map/romaniaMap.css";

interface FirstMatchProps {
  /** Quizul cuiva care așteaptă deja adversar; lipsă = deschizi tu unul */
  waiting?: ReactNode;
  onPlay: () => void;
  onPractice: () => void;
}

/** După ce are bază, jucătorul nou alege: primul meci sau câteva întrebări de unul singur. */
export default function FirstMatch({ waiting, onPlay, onPractice }: FirstMatchProps) {
  return (
    <section className="map-card first-match">
      <h2>Joci sau exersezi?</h2>
      <p>Joci un quiz cu altcineva sau exersezi singur.</p>
      {waiting && <p>Cineva așteaptă deja un adversar: {waiting}</p>}
      <div className="first-match-actions">
        <button type="button" className="btn-primary" onClick={onPlay}>Joacă</button>
        <button type="button" className="btn-secondary" onClick={onPractice}>Exersează</button>
      </div>
    </section>
  );
}
