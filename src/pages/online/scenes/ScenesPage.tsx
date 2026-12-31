import { useState } from "react";
import SceneDeck, { SceneSlot } from "./SceneDeck";
import { SCENE_NAMES } from "./QuizScene";

/** Scenele din întrebări, de încercat. Doar la `npm run dev`: /proba/scene?resort?gol=4 sau fără nimic, pentru exemple. */

const EXAMPLES = [
  "resort?gol=5&intinde=2&mase=0,200,300&cere=lungime", "resort?gol=3&intinde=3&mase=0,200&cere=alungire",
  "densitate?apa=50&corp=aluminiu:20", "densitate?apa=40&corp=aluminiu:29,fier:10", "balanta?masa=200&loc=pamant&apoi=luna",
  "dinamometru?forta=2.4", "dinamometru?masa=500&loc=luna", "semne?bun=b", "semne?bun=d",
  "frecare?greutate=4&prinde=0.3&apoi=fata", "frecare?greutate=4&prinde=0.3&apoi=greutate", "frecare?greutate=4&prinde=0.3&apoi=gheata",
  "led-fara-rezistor", "fir-lipsa", "led-invers", "potentiometru", "rezistor",
  "microscop?ce=stomate", "microscop?ce=cloroplaste", "microscop?ce=nodozitati", "microscop?ce=samanta", "microscop?ce=radacina", "microscop?ce=polen",
  "ghivece?ce=palida", "ghivece?ce=ofilita", "ghivece?ce=la-frig", "ghivece?ce=sol-acid", "ghivece?ce=doua-seminte",
  "sodiu?la=0.25&pana=4", "sodiu?la=9.5",
];

export default function ScenesPage() {
  const asked = decodeURIComponent(window.location.search.slice(1));
  const [chosen, setChosen] = useState(asked || EXAMPLES[0]);
  const [after, setAfter] = useState(false);
  const src = `/scena/${chosen}${after ? `${chosen.includes("?") ? "&" : "?"}dupa=1` : ""}`;
  return (
    <div className="lobby-layout">
      <h1>Scenele din întrebări</h1>
      <SceneDeck scenes={[{ src, alt: chosen }]}><SceneSlot src={src} alt={chosen} /></SceneDeck>
      <button type="button" className="btn-primary" onClick={() => setAfter(!after)}>{after ? "Înainte de răspuns" : "După răspuns"}</button>
      <input className="auth-input" aria-label="Scena și valorile ei" value={chosen} onChange={(e) => setChosen(e.target.value)} />
      <select className="auth-select auth-input" aria-label="Exemple" value={chosen} onChange={(e) => {
        setAfter(false);
        setChosen(e.target.value);
      }}>
        {[...new Set([chosen, ...EXAMPLES])].map((example) => <option key={example}>{example}</option>)}
      </select>
      <p>Scene: {SCENE_NAMES.join(", ")}.</p>
    </div>
  );
}
