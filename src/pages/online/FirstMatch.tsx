import type { ReactNode } from "react";
import "./map/romaniaMap.css";

interface FirstMatchProps {
  /** Quizul cuiva care așteaptă deja adversar; lipsă = deschizi tu unul */
  waiting?: ReactNode;
  onPlay: () => void;
}

/** După ce are bază, jucătorul nou are un singur lucru de făcut: primul meci. */
export default function FirstMatch({ waiting, onPlay }: FirstMatchProps) {
  return (
    <section className="map-card first-match">
      <h2>Joacă primul meci</h2>
      {waiting ? (
        <>
          <p>Cineva așteaptă deja un adversar:</p>
          <p>{waiting}</p>
        </>
      ) : (
        <p>Deschizi un quiz scurt, cu 5 întrebări din toate categoriile, și aștepți să intre cineva.</p>
      )}
      <button type="button" className="btn-primary" onClick={onPlay}>
        Joacă primul meci
      </button>
      <p className="map-card-note">Strângi XP din răspunsurile corecte, chiar dacă pierzi. Dacă ieși din meci, pierzi.</p>
    </section>
  );
}
