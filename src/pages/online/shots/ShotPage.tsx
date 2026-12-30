import { lazy, Suspense, type ReactNode } from "react";
import { useParams } from "react-router-dom";
import type { LabSetup } from "../../../content/garden/chapters/types";
import "../../../styles/scene-lesson.css";
import { BurnShot, LimitShot, MissingWireShot, ReversedShot } from "./CircuitShots";
import { LensShot, PotsShot } from "./GardenShots";
import "./shots.css";

/**
 * Scenele din lecții, din care tools/quiz/shots.mjs face pozele pentru întrebările din Lumea Online.
 * Doar la `npm run dev`: /proba/poze/<nume>-1 (înainte) și /proba/poze/<nume>-2 (după răspuns).
 */

const SodiumShot = lazy(() => import("./SodiumShot"));

type Pot = Omit<LabSetup["pots"][number], "id" | "place"> & { place?: LabSetup["pots"][number]["place"] };
/** Ghivecele A și B (sau unul singur), pe pervaz dacă nu scrie altfel */
const lab = (day: number, ...pots: Pot[]): LabSetup => ({
  pots: pots.map((pot, i) => ({ place: "pervaz", ...pot, id: "AB"[i] })),
  day,
  hide_names: true,
});

/** Scriptul își ia de aici numele: câte unul pe rând, între ghilimele, la început de rând. */
const SHOTS: Record<string, (after: boolean) => ReactNode> = {
  "led-fara-rezistor": (after) => <BurnShot after={after} />,
  "fir-lipsa": (after) => <MissingWireShot after={after} />,
  "led-invers": (after) => <ReversedShot after={after} />,
  "potentiometru": (after) => <LimitShot place="pot" after={after} />,
  "rezistor": (after) => <LimitShot place="burn" after={after} />,

  "stomate": (after) => <LensShot after={after} setup={{ lab: lab(18, { dry_from_day: 14 }, {}), zone: "stomata", mag: 400, after: ["stomate închise", "stomate deschise"] }} />,
  "cloroplaste": (after) => <LensShot after={after} setup={{ lab: lab(14, { place: "dulap" }, {}), zone: "leaf", mag: 400, after: ["la întuneric", "la lumină"] }} />,
  "nodozitati": (after) => <LensShot after={after} setup={{ lab: lab(30, { soil: "acid" }, {}), zone: "nodule", mag: 100, after: ["sol acid", "sol neutru"] }} />,
  "samanta": (after) => <LensShot after={after} setup={{ lab: lab(4, { watering: "manual", dry_soil: true }, {}), zone: "seed", mag: 400, noun: "Sămânța", after: ["uscată", "umflată de apă"] }} />,
  "radacina": (after) => <LensShot after={after} setup={{ lab: lab(12, { watering: "high" }, {}), zone: "root", mag: 100, after: ["prea multă apă", "apă și aer"] }} />,
  "polen": (after) => <LensShot after={after} setup={{ lab: lab(46, {}), zone: "flower", mag: 100, after: ["tuburi de polen", ""] }} />,

  "planta-palida": (after) => <PotsShot after={after} lab={lab(24, { place: "camera" }, {})} tool="luxmeter" />,
  "planta-ofilita": (after) => <PotsShot after={after} lab={lab(20, { later: [{ day: 12, watering: "high" }] }, {})} tool="moisture" />,
  "planta-la-frig": (after) => <PotsShot after={after} lab={lab(22, { later: [{ day: 12, warmth: "rece" }] }, {})} tool="thermometer" />,
  "sol-acid": (after) => <PotsShot after={after} lab={lab(30, { soil: "acid" }, {})} tool="ph" />,
  "lumina-si-samanta": (after) => <PotsShot after={after} lab={lab(after ? 7 : 0, { place: "dulap" }, {})} />,

  "sodiu-gaz": (after) => <SodiumShot at={after ? 4 : 0.25} />,
  "fenolftaleina": (after) => <SodiumShot at={after ? 9.5 : 0} />,
};

export default function ShotPage() {
  const { name = "" } = useParams<{ name: string }>();
  const [, scene, moment] = /^(.+)-([12])$/.exec(name) ?? [];
  return (
    <div className="shot">
      <Suspense fallback={null}>{SHOTS[scene]?.(moment === "2") ?? <p>{Object.keys(SHOTS).join(", ")}</p>}</Suspense>
    </div>
  );
}
