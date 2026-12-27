import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { invalidate } from "@react-three/fiber";
import SceneIcon from "../garden/lessons/scene/SceneIcon";
import { beatAt, countsAt, equationAt, fromScheme, labTimeAt, schemeEnd, storyOf, toScheme, type Beat, type Counts } from "./atomStory";
import { BURST_END, burstBeatAt, burstCounts, burstLabTime, type BurstBeat } from "./burst";
import { burstSchemeAt } from "./burstScheme";
import { FIRE_END, fireAt, fireBeatAt, fireLabTime, type FireBeat } from "./fire";
import { fireCounts } from "./fireCloud";
import { schemeAt } from "./scheme";
import type { Setup } from "./sodiumModel";

/** Derularea la nivel de atomi: timpul poveștii, textul de acum, numărătoarea și comenzile de jos. */

/** `ions` și `result` = finalul schemei; restul poveștii se vede doar în 3D */
type Part = Beat | "ions" | "result";
/** `scheme` = ca în manual, 2D; `whole` = bucata în 3D */
export type AtomView = "scheme" | "whole";

const SAYS: Record<Part, ReactNode> = {
  metal: <>O felie de la marginea bucății, mărită de zeci de milioane de ori. <strong>Fiecare bilă e un atom de sodiu, cu electronul lui galben pe margine.</strong></>,
  meet: <>Vine apa. Oxigenul (roșu) și cei doi hidrogeni (albi) <strong>se țin împreună prin electroni puși în comun.</strong></>,
  leave: <>Sodiul își dă electronul galben, care pornește spre apă. <strong>Rămâne ionul Na⁺</strong>, mai mic și cu sarcină pozitivă.</>,
  split: <>În apă nu e loc pentru încă un electron, așa că se rupe o legătură. <strong>Un hidrogen pleacă cu electronul lui, iar cel galben îi ia locul la oxigen:</strong> apare ionul HO⁻.</>,
  bond: <>Fiecare hidrogen are un electron și îi mai lipsește unul. <strong>Pun electronii în comun și așa au amândoi câte doi: asta e H₂</strong>, gazul din bule.</>,
  rest: <>La fel pățesc și ceilalți atomi, câte doi. <strong>De asta bucata se tot micșorează.</strong></>,
  done: <>Nu mai e sodiu metalic. <strong>Ionii Na⁺ și HO⁻ se atrag, dar nu se lipesc:</strong> plutesc prin apă și împreună sunt soda caustică. H₂ iese în aer.</>,
  ions: <>Oxigenul și hidrogenul <strong>au electroni în comun</strong>. Na⁺ și HO⁻ nu: au marginea plină, cu câte 8, și <strong>se atrag doar pentru că unul e plus și celălalt minus</strong>.</>,
  result: <><strong>2 Na + 2 H₂O → 2 NaOH + H₂.</strong> H₂ a ieșit în aer, ca gaz. Na⁺ și HO⁻ rămân în apă și plutesc separat. Dacă apa se evaporă, rămâne soda caustică solidă.</>,
};
const SCHEME_SAYS: Partial<typeof SAYS> = {
  metal: <>Doi atomi de sodiu, ca în manual: nucleul la mijloc și <strong>11 electroni pe trei straturi: 2, 8 și 1.</strong> Cel galben, singur pe margine, e ținut slab.</>,
  meet: <>Vine apa. Hidrogenul își ține strâns singurul electron. Nu îl dă, ci <strong>îl pune în comun cu oxigenul</strong>: câte o pereche la fiecare legătură.</>,
  leave: <>Sodiul își dă ușor electronul galben, pentru că sub el are un strat plin, cu 8. <strong>Rămâne ionul Na⁺</strong>: 11 protoni, dar numai 10 electroni.</>,
};

/** Trei povești, fiecare ca schemă și în 3D */
export type Tale = "calm" | "fire" | "burst";
const BURST_SAYS: Record<BurstBeat, ReactNode> = {
  touch: <>Aici e mult sodiu, topit și încins. <strong>Foarte mulți atomi ating apa deodată</strong>, fiecare cu electronul lui galben.</>,
  leave: <>Atomii de la margine își dau electronii <strong>aproape în aceeași clipă</strong>. În realitate e de miliarde de ori mai repede decât vezi aici.</>,
  repel: <>La margine au rămas doar ioni Na⁺, înghesuiți. <strong>Plus și plus se resping</strong>, așa că se împing unul pe altul.</>,
  spikes: <>Nu mai pot sta la un loc: <strong>marginea aruncă țepi de sodiu în apă.</strong></>,
  chain: <>Țepii ating apă nouă, deci pleacă și mai mulți electroni și rămân și mai mulți ioni cu plus. <strong>Totul merge din ce în ce mai repede.</strong></>,
  boom: <>Explozie! <strong>Bucata se împrăștie în toate părțile.</strong> Apar brusc multă căldură și mult H₂, care poate lua foc: a doua bubuitură.</>,
};
const BURST_CHAPTER: Record<BurstBeat, string> = { touch: "sodiul atinge apa", leave: "pleacă electronii", repel: "ionii se resping", spikes: "apar țepii", chain: "din ce în ce mai repede", boom: "explozia" };

const FIRE_SAYS: Record<FireBeat, ReactNode> = {
  air: <>H₂ a ieșit din apă și s-a amestecat cu aerul, care are oxigen, O₂. <strong>Cât e rece, moleculele doar se ciocnesc:</strong> nu arde nimic.</>,
  break: <>Reacția a încins sodiul. <strong>Căldura rupe legăturile</strong>, iar atomii rămân singuri, fiecare cu locuri goale.</>,
  water: <>Oxigenul are 6 electroni pe margine, deci două locuri goale. <strong>Pune electroni în comun cu doi hidrogeni și iese apă, H₂O.</strong></>,
  heat: <>Legăturile noi dau <strong>mai multă căldură decât a costat ruperea celor vechi.</strong> Asta e flacăra, iar căldura ei aprinde și restul hidrogenului.</>,
  yellow: <>Flacăra hidrogenului abia se vede. <strong>Galbenul vine de la sodiu:</strong> căldura îi ridică electronul de pe margine, iar când cade înapoi, dă lumină galbenă.</>,
};
/** În 3D nu se văd electronii și locurile goale, deci textul vorbește despre bile */
const FIRE_WHOLE_SAYS: Partial<typeof FIRE_SAYS> = {
  break: <>Reacția a încins sodiul. <strong>Căldura rupe legăturile</strong> și moleculele se desfac în atomi: oxigen (roșu) și hidrogen (alb).</>,
  water: <>Atomii singuri nu rămân așa. <strong>Fiecare oxigen se leagă de doi hidrogeni și iese apă, H₂O.</strong></>,
  yellow: <>Flacăra hidrogenului abia se vede. <strong>Galbenul vine de la sodiu:</strong> căldura îi ridică electronul, iar norul se umflă. Când electronul cade înapoi, iese lumină galbenă.</>,
};
const BURST_SCHEME_SAYS: typeof BURST_SAYS = {
  touch: <>Trei atomi de la marginea bucății ating apa. <strong>Fiecare are 11 protoni și 11 electroni</strong>, iar cel galben e ținut slab.</>,
  leave: <>Toți trei își dau electronul galben <strong>aproape în aceeași clipă</strong>. El trece în apă, iar în urmă rămâne ionul Na⁺.</>,
  repel: <>Fiecare are acum 11 protoni, dar numai 10 electroni. <strong>Sunt toți cu plus, unul lângă altul, așa că se resping.</strong></>,
  spikes: <>Cel din mijloc nu are loc în lături, <strong>așa că e aruncat în apă</strong>. Așa începe un țep.</>,
  chain: <>În locul lui vine alt atom, care își pierde și el electronul. <strong>Apar tot mai mulți ioni cu plus, tot mai repede.</strong></>,
  boom: <>Explozie! Aici sunt doar patru ioni care se împing. <strong>În bucată sunt enorm de mulți deodată:</strong> îi vezi mai bine în 3D.</>,
};
const FIRE_CHAPTER: Record<FireBeat, string> = { air: "hidrogenul și aerul", break: "căldura rupe legăturile", water: "se formează apa", heat: "flacăra", yellow: "de ce e galbenă" };

/** Pentru cititorul de ecran: unde ești pe linia de timp */
const CHAPTER: Record<Part, string> = { metal: "atomii de sodiu", meet: "vine apa", leave: "pleacă electronii", split: "apa se desface", bond: "se formează hidrogenul", rest: "restul atomilor", done: "sfârșitul", ions: "ionii se atrag", result: "rezultatul" };

/** Fără Na⁺ și HO⁻ cât sunt zero: apar când se formează */
const FORMULAS: { key: keyof Counts; name: string; className: string }[] = [
  { key: "sodium", name: "Na", className: "is-sodium" },
  { key: "water", name: "H₂O", className: "is-water" },
  { key: "ions", name: "Na⁺", className: "is-ion" },
  { key: "hydroxide", name: "HO⁻", className: "is-hydroxide" },
  { key: "hydrogen", name: "H₂", className: "is-hydrogen" },
];

/** Ce se numără la foc, în 3D */
const MOLECULES = [
  { key: "hydrogen", name: "H₂", className: "is-hydrogen" },
  { key: "oxygen", name: "O₂", className: "is-water" },
  { key: "water", name: "H₂O", className: "is-water" },
] as const;

export function useAtomStory(setup: Setup, active: boolean, showLab: (t: number) => void, tale: Tale) {
  const fire = tale === "fire";
  const burst = tale === "burst";
  const story = useMemo(() => storyOf(setup), [setup]);
  const time = useRef(0);
  const slider = useRef<HTMLInputElement>(null);
  const [view, setView] = useState<AtomView>("scheme");
  /** Cere un desen nou schemei; scena 3D se redesenează prin `invalidate` */
  const paint = useRef<(() => void) | null>(null);
  const scheme = view === "scheme";
  /** Doar schema reacției are alt timp decât scena ei 3D */
  const squeezed = scheme && tale === "calm";
  const length = fire ? FIRE_END : burst ? BURST_END : squeezed ? schemeEnd(story) : story.end;
  const [beat, setBeat] = useState<Part>("metal");
  const [fireBeat, setFireBeat] = useState<FireBeat>("air");
  const [burstBeat, setBurstBeat] = useState<BurstBeat>("touch");
  const [counts, setCounts] = useState(() => countsAt(story, 0));
  const [molecules, setMolecules] = useState(() => fireCounts(0));
  const [playing, setPlaying] = useState(false);

  /** `time` e mereu timpul poveștii întregi; cursorul arată timpul vederii de acum. */
  const onSlider = useCallback((s: number) => (squeezed ? toScheme(story, s) : s), [squeezed, story]);
  const goTo = useCallback((shown: number) => {
    const s = squeezed ? fromScheme(story, shown) : shown;
    time.current = s;
    if (slider.current) slider.current.value = String(shown);
    if (fire) {
      showLab(fireLabTime(setup, s));
      setFireBeat(fireBeatAt(s));
      const next = fireCounts(s);
      setMolecules((now) => (MOLECULES.every(({ key }) => now[key] === next[key]) ? now : next));
      invalidate();
      paint.current?.();
      return;
    }
    showLab(burst ? burstLabTime(setup, s) : labTimeAt(story, s));
    const part = beatAt(story, s);
    if (burst) setBurstBeat(burstBeatAt(s));
    else setBeat(scheme && (part === "rest" || part === "done") ? (shown < equationAt(story) ? "ions" : "result") : part);
    const next = burst ? burstCounts(s) : countsAt(story, s);
    setCounts((now) => (FORMULAS.every(({ key }) => now[key] === next[key]) ? now : next));
    invalidate();
    paint.current?.();
  }, [setup, story, scheme, fire, burst, showLab]);
  const onTick = useCallback((dt: number) => {
    const next = Math.min(length, onSlider(time.current) + dt);
    goTo(next);
    if (next >= length) setPlaying(false);
  }, [length, onSlider, goTo]);
  // Când intri sau alegi altă poveste, pornește de la început. La schimbarea vederii rămâne la aceeași clipă.
  const entered = useRef<Tale | null>(null);
  useLayoutEffect(() => {
    const same = entered.current === tale;
    if (active) goTo(same ? onSlider(time.current) : 0);
    if (!active) setPlaying(false);
    else if (!same) setPlaying(true);
    entered.current = active ? tale : null;
  }, [active, tale, goTo, onSlider]);
  const toggle = useCallback(() => {
    if (onSlider(time.current) >= length) goTo(0);
    setPlaying((now) => !now);
  }, [length, onSlider, goTo]);
  const figure = useCallback(() => (fire ? fireAt(time.current) : burst ? burstSchemeAt(time.current) : schemeAt(story, toScheme(story, time.current))), [fire, burst, story]);

  const controls = (
    <>
      {fire && !scheme ? (
        <p className="chem-readings chem-counts">
          {fireBeat === "yellow" ? <><span className="is-yellow">electronul de pe margine</span><span className="is-sodium">sodiu, Na</span></> : MOLECULES.map(({ key, name, className }) => (
            <span key={key} className={className} hidden={molecules[key] === 0}>
              <strong>{molecules[key]}</strong> {name}
            </span>
          ))}
        </p>
      ) : fire ? (
        <p className="chem-readings chem-counts is-legend">
          <span className="is-electron">{fireBeat === "yellow" ? "electron" : "al oxigenului"}</span>
          <span className="is-green" hidden={fireBeat === "yellow"}>al hidrogenului</span>
          <span className="is-yellow" hidden={fireBeat !== "yellow"}>electronul de pe margine</span>
          <span className="is-nucleus">nucleu</span>
        </p>
      ) : scheme ? (
        <p className="chem-readings chem-counts is-legend">
          <span className="is-electron">electron</span>
          <span className="is-yellow">dat de sodiu</span>
          <span className="is-green">al hidrogenului</span>
          <span className="is-nucleus">nucleu</span>
        </p>
      ) : (
        <p className="chem-readings chem-counts">
          <span className="is-yellow">electron dat de sodiu</span>
          {FORMULAS.map(({ key, name, className }) => (
            <span key={key} className={className} hidden={counts[key] === 0}>
              <strong>{counts[key]}</strong> {name}
            </span>
          ))}
        </p>
      )}
      <div className="chem-scrub">
        <button type="button" className="scene-round" aria-label={playing ? "Pauză" : "Pornește"} onClick={toggle}>
          <SceneIcon name={playing ? "pause" : "play"} />
        </button>
        <input
          ref={slider}
          className="chem-time"
          type="range"
          min={0}
          key={`${tale} ${view}`}
          max={length}
          step={0.05}
          defaultValue={onSlider(time.current)}
          aria-label="Derulează reacția atomilor"
          aria-valuetext={fire ? FIRE_CHAPTER[fireBeat] : burst ? BURST_CHAPTER[burstBeat] : CHAPTER[beat]}
          onPointerDown={() => setPlaying(false)}
          onInput={(e) => {
            setPlaying(false);
            goTo(Number(e.currentTarget.value));
          }}
        />
      </div>
    </>
  );
  return { time, figure, scheme, paint, view, setView, playing, says: fire ? (!scheme && FIRE_WHOLE_SAYS[fireBeat]) || FIRE_SAYS[fireBeat] : burst ? (scheme ? BURST_SCHEME_SAYS : BURST_SAYS)[burstBeat] : (scheme && SCHEME_SAYS[beat]) || SAYS[beat], controls, toggle, onTick };
}
