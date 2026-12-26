import { lazy, Suspense, useMemo, useRef, useState } from "react";
import SceneBubble from "../lessons/scene/SceneBubble";
import SceneNext from "../lessons/scene/SceneNext";
import SceneShell from "../lessons/scene/SceneShell";
import { podsOf, type HomeGame } from "./homeGame";
import type { ScreenPoint } from "./picking";
import type { BowlBean } from "./ShellingScene";
import Sweep from "./Sweep";

const ShellingScene = lazy(() => import("./ShellingScene"));

const beansText = (n: number) => (n === 1 ? "un bob" : n < 20 ? `${n} boabe` : `${n} de boabe`);

/** După cules: desfaci păstaia cu degetul, scoți boabele în castron și alegi unul de plantat. */
export default function Shelling({ game, onPlant, onExit }: { game: HomeGame; onPlant: () => void; onExit: () => void }) {
  const pods = useMemo(() => podsOf(game), [game]);
  const total = pods.reduce((sum, n) => sum + n, 0);
  const [pod, setPod] = useState(0);
  const [opened, setOpened] = useState(false);
  /** Butonul o desface singur */
  const [auto, setAuto] = useState(false);
  /** Boabele scoase din păstaia de acum */
  const [taken, setTaken] = useState<ReadonlySet<number>>(new Set());
  const [bowl, setBowl] = useState<BowlBean[]>([]);
  const [choosing, setChoosing] = useState(false);
  const [chosen, setChosen] = useState<number | null>(null);
  const path = useRef<ScreenPoint[]>([]);
  const count = pods[pod] ?? 0;
  const empty = taken.size === count;
  const more = pod + 1 < pods.length;

  const take = (places: number[]) => {
    const fresh = places.filter((i) => !taken.has(i));
    if (fresh.length === 0) return;
    setTaken(new Set([...taken, ...fresh]));
    setBowl([...bowl, ...fresh.map((place, i) => ({ place, of: count, delay: 0.08 * i }))]);
  };
  const nextPod = () => {
    path.current = [];
    setPod(pod + 1);
    setOpened(false);
    setAuto(false);
    setTaken(new Set());
    setChoosing(false);
    setChosen(null);
  };
  const shellAll = () => {
    const left = total - bowl.length;
    setBowl([...bowl, ...Array.from({ length: left }, (_, i) => ({ place: i % 5, of: 5, delay: 0.03 * i }))]);
    setPod(pods.length - 1);
    setTaken(new Set(Array.from({ length: pods[pods.length - 1] }, (_, i) => i)));
    setOpened(true);
    setChoosing(true);
  };

  const bubble = choosing ? (
    <>
      Ai {beansText(bowl.length)} în castron, toate dintr-un singur bob. <strong>{chosen === null ? "Atinge-l pe cel pe care îl plantezi." : "Pe acesta îl plantezi?"}</strong>
    </>
  ) : !opened ? (
    pod === 0 ? (
      "Păstaia e uscată și foșnește. Trage cu degetul de-a lungul ei, ca s-o desfaci."
    ) : (
      "Desfă și păstaia asta, de la codiță spre vârf."
    )
  ) : !empty ? (
    `Înăuntru ${count === 1 ? "e" : "sunt"} ${beansText(count)}. Treci cu degetul peste boabe, ca să cadă în castron.`
  ) : (
    `Ai ${beansText(bowl.length)} în castron. ${more ? "Mai desfaci o păstaie sau alegi un bob de plantat?" : "Alege unul de plantat."}`
  );

  return (
    <SceneShell
      nav={{ stepIndex: 0, stepCount: 0, canOpen: () => false, onOpenStep: () => {}, onExit }}
      badge={`${bowl.length} din ${total}`}
      phase={choosing ? "choose" : "shell"}
      stage={(insets) => (
        <>
          <Suspense fallback={<p className="scene-lesson-loading">Se încarcă scena…</p>}>
            <ShellingScene
              insets={insets}
              pod={choosing ? null : pod}
              count={count}
              auto={auto}
              opened={opened}
              taken={taken}
              bowl={bowl}
              path={path}
              chosen={chosen}
              onOpened={() => setOpened(true)}
              onTake={take}
              onChoose={choosing ? setChosen : undefined}
            />
          </Suspense>
          {!choosing && !empty && <Sweep path={path} />}
        </>
      )}
      top={<SceneBubble>{bubble}</SceneBubble>}
      bottom={
        <div className="scene-row">
          {!choosing && !empty && (
            <button type="button" className="scene-quiet" onClick={shellAll}>
              Desfă tot
            </button>
          )}
          {(choosing || empty) && more && (
            <button type="button" className="scene-quiet" onClick={nextPod}>
              Altă păstaie
            </button>
          )}
          {choosing ? (
            chosen !== null && <SceneNext label="Plantează-l" onClick={onPlant} />
          ) : empty ? (
            <SceneNext label="Alege un bob" onClick={() => setChoosing(true)} />
          ) : opened ? (
            <SceneNext label="Scoate boabele" onClick={() => take(Array.from({ length: count }, (_, i) => i))} />
          ) : (
            <SceneNext label="Desfă păstaia" onClick={() => setAuto(true)} />
          )}
        </div>
      }
    />
  );
}
