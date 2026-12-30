import { useMemo, useState } from "react";
import { COUNTIES, countyByCode } from "../../../content/romania/counties";
import { cityOf, levelsText } from "../../../content/romania/schools";
import { LEVELS, levelOf, type XpByCounty } from "./influence";
import { CountySelect, MapLegend, MapSource, SchoolSelect } from "./MapControls";
import RomaniaMap from "./RomaniaMap";
import { useCountySchools } from "./useCountySchools";

const WIN = 54;
const PLAYED: XpByCounty = { IS: 420, NT: 130, BC: 54, CJ: 260, SJ: 27, B: 160, CT: 69, TM: 38 };
const COUNTRY: XpByCounty = { ...Object.fromEntries(COUNTIES.map(({ code }, i) => [code, (i * 137) % 5 ? ((i * 1213) % 4600) + 60 : 0])), IS: 3200 };
const LADDER: XpByCounty = Object.fromEntries(["TM", "HD", "SB", "BV", "BZ", "TL"].map((code, i) => [code, LEVELS[i] + (i ? 0 : WIN)]));
const OPEN = { CJ: 2, B: 5, TM: 1, GL: 1 };

const VIEWS = { new: "Cont nou", played: "După câteva meciuri", ladder: "Nivelurile 1–6", country: "Toată țara" };

/** Harta Lumii Online, cu date de exemplu. Doar la `npm run dev`, la /proba/harta. */
export default function MapProbaPage() {
  const [view, setView] = useState<keyof typeof VIEWS>("played");
  const [xp, setXp] = useState<XpByCounty>(PLAYED);
  const [home, setHome] = useState<string | null>("IS");
  const [selected, setSelected] = useState<string | null>(null);
  const [inside, setInside] = useState<string | null>(null);
  const [school, setSchool] = useState<string | null>(null);
  const { schools, borders, status } = useCountySchools(inside);
  const played = Boolean(inside && xp[inside]);
  // De exemplu: ai jucat cu câteva școli din județele în care ai XP.
  const met = useMemo(() => new Set(played ? schools.filter((_, i) => i % 40 === 20).map((s) => s.id) : []), [played, schools]);
  const chosen = schools.find((s) => s.id === school);

  function enter(code: string | null) {
    setInside(code);
    setSchool(null);
  }

  function show(next: keyof typeof VIEWS) {
    setView(next);
    setXp({ new: {}, played: PLAYED, ladder: LADDER, country: COUNTRY }[next]);
    setHome(next === "new" ? null : "IS");
    setSelected(null);
    enter(null);
  }

  const county = countyByCode(selected);
  const here = selected ? (xp[selected] ?? 0) : 0;
  const quizzes = selected ? (OPEN[selected as keyof typeof OPEN] ?? 0) : 0;
  const mine = view !== "country";
  const { level, missing } = levelOf(here);

  return (
    <div className="lobby-layout">
      <div>
        <h1>Harta Lumii Online</h1>
        <p>Probă, cu date de exemplu.</p>
      </div>
      <div className="map-tabs" role="group" aria-label="Datele de exemplu">
        {(Object.keys(VIEWS) as (keyof typeof VIEWS)[]).map((key) => (
          <button key={key} type="button" aria-pressed={view === key} onClick={() => show(key)}>
            {VIEWS[key]}
          </button>
        ))}
      </div>
      <RomaniaMap xp={xp} open={OPEN} home={home} selected={selected} inside={inside} schools={schools} borders={borders} met={met} school={school} onSelect={setSelected} onEnter={enter} onSchool={setSchool} />
      <MapLegend influence={mine ? "influența ta" : "influența tuturor"} />
      <div className="map-card">
        <h2>{county ? county.name : home ? "Atinge un județ" : "Alege-ți baza"}</h2>
        <p>
          {!county
            ? home
              ? "Vezi cât XP ai strâns acolo și ce quizuri sunt deschise. Atinge-l încă o dată ca să-i vezi școlile."
              : "Atinge județul tău pe hartă sau alege-l din listă."
            : `${here > 0 ? `Nivelul ${level} · ${here} XP${missing ? `, încă ${missing} până la nivelul ${level + 1}` : ""}` : mine ? "Încă nu ai jucat cu cineva de aici" : "Încă nu a jucat nimeni de aici"} · ${
                quizzes === 0 ? "niciun quiz deschis" : quizzes === 1 ? "un quiz deschis" : `${quizzes} quizuri deschise`
              }`}
        </p>
        {chosen && <p>{[chosen.name, cityOf(chosen)].filter(Boolean).join(", ")} · {levelsText(chosen.levels)}</p>}
        <div className="map-card-actions">
          <CountySelect
            value={selected}
            onChange={(code) => {
              setSelected(code);
              enter(null);
            }}
          />
          {inside ? (
            <SchoolSelect schools={schools} status={status} value={school} onChange={setSchool} />
          ) : selected && (
            <button type="button" className="btn-secondary" onClick={() => enter(selected)}>
              Vezi școlile
            </button>
          )}
          {selected && !home && (
            <button type="button" className="btn-primary" onClick={() => setHome(selected)}>
              Aici e baza mea
            </button>
          )}
          {selected && home && mine && (
            <button type="button" className="btn-primary" onClick={() => setXp({ ...xp, [selected]: here + WIN })}>
              Un meci: +{WIN} XP
            </button>
          )}
          {selected && home && mine && (
            <button type="button" className="btn-secondary" onClick={() => setXp({ ...xp, [selected]: here + 10 * WIN })}>
              Zece meciuri
            </button>
          )}
        </div>
      </div>
      <MapSource />
    </div>
  );
}
