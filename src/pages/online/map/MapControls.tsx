import { Play } from "lucide-react";
import { COUNTIES } from "../../../content/romania/counties";
import type { School } from "../../../content/romania/schools";

const BY_NAME = [...COUNTIES].sort((a, b) => a.name.localeCompare(b.name, "ro"));

export function CountySelect({ value, onChange }: { value: string | null; onChange: (code: string | null) => void }) {
  return (
    <select className="auth-select" aria-label="Județul" value={value ?? ""} onChange={(e) => onChange(e.target.value || null)}>
      <option value="">Alege județul…</option>
      {BY_NAME.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
    </select>
  );
}

const PLACEHOLDER = { waiting: "Întâi județul", loading: "Se încarcă școlile…", ready: "Alege o școală…", failed: "Școlile nu s-au încărcat" };

export function SchoolSelect({ schools, status, value, optional, className = "auth-select", onChange }: {
  schools: School[];
  /** `waiting`: încă nu e ales județul */
  status: keyof typeof PLACEHOLDER;
  value: string | null;
  /** Se poate și fără școală */
  optional?: boolean;
  className?: string;
  onChange: (id: string | null) => void;
}) {
  return (
    <select className={className} aria-label="Școala" disabled={!schools.length} value={value ?? ""} onChange={(e) => onChange(e.target.value || null)}>
      <option value="">{optional && status === "ready" ? "Fără școală" : PLACEHOLDER[status]}</option>
      {schools.map((s) => <option key={s.id} value={s.id}>{s.city} – {s.name}</option>)}
    </select>
  );
}

export function MapLegend({ influence }: { influence: string }) {
  const dot = (color: string) => ({ "--dot": color }) as React.CSSProperties;
  return (
    <p className="map-legend">
      <span style={dot("#8b5cf6")}>{influence}</span>
      <span style={dot("#fbbf24")}>baza ta</span>
      <b>
        <span className="map-legend-quiz"><Play size={10} fill="currentColor" aria-hidden /> quiz</span>
        te așteaptă un adversar
      </b>
    </p>
  );
}

/** Cerută de licența datelor (CC BY 4.0) */
export function MapSource() {
  return (
    <p className="map-source">
      Școlile: <a href="https://data.gov.ro/dataset/retea-scolara">Ministerul Educației, rețeaua 2024–2025</a>, cu pozițiile din{" "}
      <a href="https://gisco-services.ec.europa.eu/pub/education/">Eurostat GISCO</a>, prelucrate.
      Contururile orașelor: <a href="https://open-data-ancpi.hub.arcgis.com/">ANCPI</a>, simplificate. (
      <a href="https://creativecommons.org/licenses/by/4.0/deed.ro">CC BY 4.0</a>).
    </p>
  );
}
