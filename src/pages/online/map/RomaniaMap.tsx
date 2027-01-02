import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Html } from "@react-three/drei";
import { ArrowLeft, House, Play, RotateCcw } from "lucide-react";
import { PerspectiveCamera } from "three";
import SceneCanvas from "../../../components/media/SceneCanvas";
import { COUNTIES } from "../../../content/romania/counties";
import { townsOf, type Borders, type School } from "../../../content/romania/schools";
import { prefersReducedMotion } from "../../lessons/templates/circuit3d/calm";
import { CameraRig } from "../../lessons/templates/circuit3d/TableScene";
import { useTableGestures } from "../../lessons/templates/circuit3d/useTableGestures";
import { useTableView } from "../../lessons/templates/circuit3d/useTableView";
import { zoomView, type ScreenPoint } from "../../lessons/templates/circuit3d/view";
import CountySlabs, { SLAB } from "./CountySlabs";
import { influences, quizzesText, type XpByCounty } from "./influence";
import { countyAt, countyView, holdMap, isWhole, MAP_FIT, MAP_INSETS, MAP_ROAM, MAP_START, MAP_TOP, schoolsAt, townView } from "./mapView";
import SchoolDots from "./SchoolDots";
import TownBorders from "./TownBorders";
import TownMarks from "./TownMarks";
import "./romaniaMap.css";

const TAP_REACH = 24;
const HOVER_REACH = 14;
const FLIGHT_MS = 700;
/** De la atâtea școli îngrămădite sub deget, harta se apropie în loc să aleagă una la întâmplare. */
const CROWD = { schools: 3, reach: 14, closer: 0.35 };

const nothing = () => {};

/**
 * Harta României în 3D. Camera nu se rotește: două degete o apropie, apoi un deget o mută.
 * Cât se vede toată țara, harta stă pe loc și degetul derulează pagina.
 * Prima atingere alege județul, a doua îl deschide și arată școlile.
 */
export default function RomaniaMap({ xp, open, home, selected, inside, schools, borders, met, school, onSelect, onEnter, onSchool, onQuizzes }: {
  xp: XpByCounty;
  /** Câte quizuri așteaptă jucători în fiecare județ */
  open: Record<string, number>;
  home: string | null;
  selected: string | null;
  /** Județul deschis */
  inside: string | null;
  /** Școlile județului deschis */
  schools: School[];
  /** Contururile orașelor din județul deschis */
  borders?: Borders;
  /** Școlile cu care ai jucat deja */
  met: ReadonlySet<string>;
  school: string | null;
  onSelect: (code: string | null) => void;
  onEnter: (code: string | null) => void;
  onSchool: (id: string | null) => void;
  /** Atingerea etichetei cu quizuri; fără el, alege județul */
  onQuizzes?: () => void;
}) {
  const surface = useRef<HTMLDivElement>(null);
  const insets = useRef(MAP_INSETS);
  const [camera] = useState(() => Object.assign(new PerspectiveCamera(), { manual: true }));
  const { view, turned, changeView, goTo, straighten } = useTableView(MAP_START);
  const amounts = useMemo(() => influences(xp), [xp]);

  const towns = useMemo(() => townsOf(schools), [schools]);
  const marks = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const was = useRef<string | null>(null);
  useEffect(() => {
    const element = surface.current;
    if (!element || was.current === inside) return;
    was.current = inside;
    const to = inside ? countyView(inside, { width: element.clientWidth, height: element.clientHeight }) : MAP_START;
    setHovered(null);
    goTo(to, prefersReducedMotion() ? 1 : FLIGHT_MS);
  }, [inside, goTo]);

  const markClose = useCallback(() => surface.current?.toggleAttribute("data-close", !isWhole(view.current)), [view]);
  // Două degete apropie harta; fără asta, browserul ar putea derula pagina cu ele.
  useEffect(() => {
    const element = surface.current;
    if (!element) return;
    const keep = (e: TouchEvent) => {
      if (e.touches.length > 1 && e.cancelable) e.preventDefault();
    };
    element.addEventListener("touchmove", keep, { passive: false });
    return () => element.removeEventListener("touchmove", keep);
  }, []);

  const pressed = useRef<ScreenPoint>({ x: 0, y: 0 });
  useEffect(() => {
    const element = surface.current;
    if (!element) return;
    const press = (e: PointerEvent) => {
      const rect = element.getBoundingClientRect();
      pressed.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };
    element.addEventListener("pointerdown", press);
    return () => element.removeEventListener("pointerdown", press);
  }, []);

  const pick = useCallback(() => {
    const element = surface.current;
    if (!element) return;
    const size = { width: element.clientWidth, height: element.clientHeight };
    if (inside) {
      const at = pressed.current;
      const box = element.getBoundingClientRect();
      const town = [...(marks.current?.children ?? [])].findIndex((mark) => {
        const { left, right, top, bottom } = mark.getBoundingClientRect();
        const [x, y] = [at.x + box.left, at.y + box.top];
        return (mark as HTMLElement).dataset.tap === "yes" && x > left - 6 && x < right + 6 && y > top - 8 && y < bottom + 8;
      });
      if (town >= 0) {
        onSchool(null);
        return goTo(townView(towns[town], size), prefersReducedMotion() ? 1 : FLIGHT_MS, true);
      }
      const next = zoomView(view.current, at, { x: size.width / 2, y: size.height / 2 }, CROWD.closer, { ...size, fit: MAP_FIT, insets: MAP_INSETS, roam: MAP_ROAM });
      const crowded = schoolsAt(at, schools, CROWD.reach, camera, size).length >= CROWD.schools;
      if (crowded && next.zoom < view.current.zoom * 0.8) {
        onSchool(null);
        return goTo(next, prefersReducedMotion() ? 1 : FLIGHT_MS, true);
      }
      return onSchool(schoolsAt(at, schools, TAP_REACH, camera, size)[0] ?? null);
    }
    const code = countyAt(pressed.current, camera, size);
    if (code && code === selected) onEnter(code);
    else onSelect(code);
  }, [camera, view, goTo, inside, schools, towns, selected, onSelect, onEnter, onSchool]);

  const hover = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!inside || e.pointerType !== "mouse") return;
    const rect = e.currentTarget.getBoundingClientRect();
    const at = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    setHovered(e.buttons ? null : schoolsAt(at, schools, HOVER_REACH, camera, { width: rect.width, height: rect.height })[0] ?? null);
  };

  useTableGestures({
    surface,
    camera,
    view,
    insets,
    edges: [],
    shapes: [],
    cameraOnly: true,
    panOnly: true,
    fit: MAP_FIT,
    roam: MAP_ROAM,
    onView: (next) => changeView(holdMap(next)),
    onDrag: nothing,
    onDrop: nothing,
    onTapTerminal: nothing,
    onTapWire: nothing,
    onTapPart: nothing,
    onTapTable: pick,
  });

  return (
    <div className="ro-map">
      <div
        ref={surface}
        className="ro-map-surface"
        data-near={inside ? "" : undefined}
        data-over={hovered ? "" : undefined}
        onPointerMove={hover}
        onPointerLeave={() => setHovered(null)}
      >
        <SceneCanvas camera={camera} frameloop="demand" flat>
          <CameraRig view={view} onFrame={markClose} fit={MAP_FIT} insets={MAP_INSETS} />
          <ambientLight intensity={1.15} />
          <directionalLight position={[-4, 8, 5]} intensity={1.9} />
          <group position-y={MAP_TOP} rotation-x={-Math.PI / 2}>
            <CountySlabs amounts={amounts} home={home} selected={selected} inside={inside} />
            {inside && borders && <TownBorders borders={borders} />}
            {inside && <SchoolDots schools={schools} met={met} named={hovered ?? school} view={view} />}
            {inside && <TownMarks towns={towns} layer={marks} />}
            {!inside && COUNTIES.map(({ code, center: [x, y] }) =>
              code === home || open[code] ? (
                <Html key={code} position={[x, y, SLAB]} center zIndexRange={[5, 0]} className="ro-map-pin">
                  {code === home && <House size={14} aria-hidden />}
                  {open[code] ? (
                    <button type="button" className="ro-map-open" onClick={() => (onQuizzes ? onQuizzes() : onSelect(code))}>
                      <Play size={11} fill="currentColor" aria-hidden /> {quizzesText(open[code])}
                    </button>
                  ) : null}
                </Html>
              ) : null,
            )}
          </group>
        </SceneCanvas>
        <div ref={marks} className="ro-map-towns" aria-hidden>
          {inside && towns.map((town) => (
            <span key={town.city} data-tint={town.sector && town.sector % 2 === 0 ? "even" : undefined}>
              {town.sector ? <>S<i>ector </i>{town.sector}</> : town.label}
            </span>
          ))}
        </div>
      </div>
      {inside && (
        <button type="button" className="ro-map-back" onClick={() => onEnter(null)}>
          <ArrowLeft size={18} aria-hidden /> Toată țara
        </button>
      )}
      {turned && (
        <button type="button" className="ro-map-reset" aria-label="Vezi din nou tot" onClick={straighten}>
          <RotateCcw size={20} aria-hidden />
        </button>
      )}
    </div>
  );
}
