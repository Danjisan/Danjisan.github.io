import { Component, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { countyByCode } from "../../content/romania/counties";
import { cityOf, levelsText } from "../../content/romania/schools";
import { levelOf, quizzesText } from "./map/influence";
import { CountySelect, MapLegend, MapSource, SchoolSelect } from "./map/MapControls";
import RomaniaMap from "./map/RomaniaMap";
import { useCountySchools } from "./map/useCountySchools";
import { useCountyXp } from "./useCountyXp";

const NOT_MET = new Set<string>();

/** Fără 3D pe dispozitiv, rămân lista județelor și quizurile. */
class MapBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <p className="lobby-empty">Harta nu se poate afișa aici. Alege județul din listă.</p> : this.props.children;
  }
}

/** Harta din lobby: baza, influența strânsă în meciuri și quizurile deschise pe județe. */
export default function LobbyMap({ userId, home, open, selected, onSelect, onQuizzes, onHome }: {
  userId: string;
  home: string | null;
  /** Câte quizuri deschise sunt în fiecare județ */
  open: Record<string, number>;
  selected: string | null;
  onSelect: (code: string | null) => void;
  /** Du-te la lista quizurilor din județul ales */
  onQuizzes: () => void;
  /** Salvează prima bază (apoi se schimbă din Profil); false dacă nu s-a putut */
  onHome: (code: string) => Promise<boolean>;
}) {
  const { xp, failed } = useCountyXp(userId);
  const [entered, setEntered] = useState<string | null>(null);
  // Dacă lista de quizuri revine la toată țara, iese și harta din județ.
  const inside = entered === selected ? entered : null;
  const [school, setSchool] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const { schools, borders, status } = useCountySchools(inside);
  const chosen = schools.find((s) => s.id === school);

  function enter(code: string | null) {
    setEntered(code);
    setSchool(null);
  }

  function select(code: string | null) {
    setSaveFailed(false);
    onSelect(code);
  }

  async function settle(code: string) {
    setSaving(true);
    setSaveFailed(!(await onHome(code)));
    setSaving(false);
  }

  const county = countyByCode(selected);
  return (
    <>
      <MapBoundary>
        <RomaniaMap xp={xp ?? {}} open={open} home={home} selected={selected} inside={inside} schools={schools} borders={borders} met={NOT_MET} school={school} onSelect={select} onEnter={enter} onSchool={setSchool} />
      </MapBoundary>
      <MapLegend influence="influența ta" />
      <section className="map-card">
        <h2>{county ? county.name : home ? "Harta ta" : "Alege-ți baza"}</h2>
        {county ? (
          <p>{county.code === home && <>Aici e baza ta; o schimbi din <Link to="/profil">Profil</Link>. </>}{failed ? "Influența nu s-a putut încărca." : xp ? influenceText(xp[county.code] ?? 0) : "Se încarcă…"}</p>
        ) : (
          <p>
            {home
              ? "XP-ul din fiecare meci îți crește influența în județul adversarului. Atinge un județ ca să-l vezi."
              : "Atinge județul tău pe hartă sau alege-l din listă."}
          </p>
        )}
        {chosen && <p>{[chosen.name, cityOf(chosen)].filter(Boolean).join(", ")} · {levelsText(chosen.levels)}</p>}
        <div className="map-card-actions">
          <CountySelect
            value={selected}
            onChange={(code) => {
              select(code);
              enter(null);
            }}
          />
          {inside ? (
            <SchoolSelect schools={schools} status={status} value={school} onChange={setSchool} />
          ) : selected && (
            <button type="button" className="btn-secondary" onClick={() => enter(selected)}>Vezi școlile</button>
          )}
          {selected && home && open[selected] > 0 && (
            <button type="button" className="btn-primary" onClick={onQuizzes}>Vezi {quizzesText(open[selected])}</button>
          )}
          {selected && !home && (
            <button type="button" className="btn-primary" disabled={saving} onClick={() => void settle(selected)}>
              {saving ? "Se salvează…" : "Aici e baza mea"}
            </button>
          )}
        </div>
        {!home && <p className="map-card-note">Când deschizi un quiz, ceilalți văd județul, nu și numele tău.</p>}
        {saveFailed && <p className="form-error" role="alert">Baza nu s-a putut salva. Încearcă din nou.</p>}
      </section>
      <MapSource />
    </>
  );
}

function influenceText(xp: number): string {
  if (!xp) return "Încă nu ai influență aici. Joacă și strânge puncte cu cineva din județ.";
  const { level, missing } = levelOf(xp);
  return `Nivelul ${level} · ${xp} XP${missing ? `, încă ${missing} până la nivelul ${level + 1}` : ""}`;
}
