import { Component, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { countyByCode } from "../../content/romania/counties";
import { cityOf, levelsText } from "../../content/romania/schools";
import { levelOf } from "./map/influence";
import { CountySelect, MapLegend, MapSource, SchoolSelect } from "./map/MapControls";
import RomaniaMap from "./map/RomaniaMap";
import { useCountySchools } from "./map/useCountySchools";
import { useCountyXp } from "./useCountyXp";

const NOT_MET = new Set<string>();

/** Fără 3D pe dispozitiv, rămân quizurile și, la alegerea bazei, lista județelor. */
class MapBoundary extends Component<{ fallback: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <p className="lobby-empty">{this.props.fallback}</p> : this.props.children;
  }
}

/** Harta din lobby: baza, influența strânsă în meciuri și quizurile deschise pe județe. */
export default function LobbyMap({ userId, home, homeSchool, open, onQuizzes, onHome }: {
  userId: string;
  home: string | null;
  /** Codul școlii alese la bază */
  homeSchool: string | null;
  /** Câte quizuri deschise sunt în fiecare județ */
  open: Record<string, number>;
  /** Du-te la lista quizurilor deschise */
  onQuizzes: () => void;
  /** Salvează prima bază (apoi se schimbă din Profil); false dacă nu s-a putut */
  onHome: (code: string, school: string | null) => Promise<boolean>;
}) {
  const { xp, failed } = useCountyXp(userId);
  const [selected, setSelected] = useState<string | null>(null);
  const [entered, setEntered] = useState<string | null>(null);
  // Dacă se alege alt județ, harta iese din cel deschis.
  const inside = entered === selected ? entered : null;
  const [school, setSchool] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const { schools, borders, status } = useCountySchools(home ? inside : selected);
  const base = useCountySchools(homeSchool ? home : null).schools.find((s) => s.id === homeSchool);
  const shown = school ?? (inside && inside === home ? homeSchool : null);
  const chosen = schools.find((s) => s.id === shown);

  function enter(code: string | null) {
    setEntered(code);
    // La alegerea bazei, școala aleasă din listă rămâne când te apropii sau te depărtezi.
    if (home) setSchool(null);
  }

  function select(code: string | null) {
    setSaveFailed(false);
    if (code !== selected) setSchool(null);
    setSelected(code);
  }

  async function settle(code: string) {
    setSaving(true);
    setSaveFailed(!(await onHome(code, school)));
    setSaving(false);
  }

  const county = countyByCode(selected);
  return (
    <>
      {/* Fără bază, asta e primul lucru de făcut: stă deasupra hărții și nu-și schimbă înălțimea când alegi. */}
      {!home && (
        <section className="map-card">
          <h2>Întâi, alege-ți baza</h2>
          <p>Baza e locul pentru care joci: județul tău și, dacă vrei, școala. XP-ul din meciuri luminează pe hartă județul adversarului.</p>
          <div className="map-card-actions map-card-actions--base">
            <CountySelect
              value={selected}
              onChange={(code) => {
                select(code);
                enter(null);
              }}
            />
            <SchoolSelect schools={schools} status={selected ? status : "waiting"} value={school} optional onChange={setSchool} />
            <button type="button" className="btn-primary" disabled={!selected || saving} onClick={() => selected && void settle(selected)}>
              {saving ? "Se salvează…" : "Aici e baza mea"}
            </button>
          </div>
          {saveFailed && <p className="form-error" role="alert">Baza nu s-a putut salva. Încearcă din nou.</p>}
          <p className="map-card-note">Când deschizi un quiz, ceilalți văd județul, nu și numele sau școala ta.</p>
        </section>
      )}
      <MapBoundary fallback={home ? "Harta nu se poate afișa aici, dar poți juca." : "Harta nu se poate afișa aici. Alege județul din listă."}>
        <RomaniaMap xp={xp ?? {}} open={open} home={home} selected={selected} inside={inside} schools={schools} borders={borders} met={NOT_MET} school={shown} onSelect={select} onEnter={enter} onSchool={setSchool} onQuizzes={onQuizzes} />
      </MapBoundary>
      <MapLegend influence="influența ta" />
      {home && <section className="map-card">
        <h2>{county ? county.name : "Harta ta"}</h2>
        {county ? (
          <p>{county.code === home && <>Aici e baza ta{base && `: ${base.name}`}; o schimbi din <Link to="/profil">Profil</Link>. </>}{failed ? "Influența nu s-a putut încărca." : xp ? influenceText(xp[county.code] ?? 0) : "Se încarcă…"}</p>
        ) : (
          <p>{base && `Baza ta: ${base.name}, ${countyByCode(home)?.name}. `}XP-ul din fiecare meci îți crește influența în județul adversarului. Atinge un județ ca să-l vezi.</p>
        )}
        {!homeSchool && (!county || county.code === home) && <p>Poți să-ți alegi și școala, din <Link to="/profil">Profil</Link>.</p>}
        {chosen && <p>{[chosen.name, cityOf(chosen)].filter(Boolean).join(", ")} · {levelsText(chosen.levels)}</p>}
        {selected && (
          <div className="map-card-actions">
            {inside ? (
              <SchoolSelect schools={schools} status={status} value={shown} onChange={setSchool} />
            ) : (
              <button type="button" className="btn-secondary" onClick={() => enter(selected)}>Vezi școlile</button>
            )}
          </div>
        )}
      </section>}
      <MapSource />
    </>
  );
}

function influenceText(xp: number): string {
  if (!xp) return "Încă nu ai influență aici. Joacă și strânge puncte cu cineva din județ.";
  const { level, missing } = levelOf(xp);
  return `Nivelul ${level} · ${xp} XP${missing ? `, încă ${missing} până la nivelul ${level + 1}` : ""}`;
}
