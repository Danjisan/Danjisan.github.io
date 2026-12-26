import { lazy, Suspense, useMemo, type RefObject } from "react";
import type { TagLine } from "../lab/LabScene";
import type { ScreenInsets } from "../lab/labCamera";
import { potLight, sceneDaylight } from "../lab/calmLight";
import { growthAt } from "../lab/potTimeline";
import { placeAt, plantAt, soilAt, timelineOf, type HomeGame } from "./homeGame";
import { SOIL_TINT, looseSoil } from "./homeLook";
import { podKey, type ScreenPoint } from "./picking";
import type { Hand } from "./useHand";

const LabScene = lazy(() => import("../lab/LabScene"));
const HandLayer = lazy(() => import("./HandLayer"));
const PodPicker = lazy(() => import("./PodPicker"));

const SPOTS = [{ id: "A", x: 0 }];

/** Culesul cu mâna: ce ai desprins până acum și pe unde trece degetul. */
export interface Picking {
  picked: string[];
  sweep: RefObject<ScreenPoint[]>;
  onPick: (keys: string[]) => void;
}

/** Ghiveciul de acasă, în scena din laborator. */
export default function HomeStage({ game, hour, steady, insets, label, status, hand, onPour, picking }: {
  game: HomeGame;
  hour: number;
  /** Timpul trece repede: scena stă pe lumină de zi (vezi `calmLight.ts`) */
  steady: boolean;
  insets: ScreenInsets;
  label: string;
  status?: TagLine[];
  hand: Hand;
  onPour: (item: "soil" | "water", seconds: number) => void;
  picking?: Picking;
}) {
  const grown = plantAt(game, hour);
  const { harvest } = game;
  const picked = picking?.picked;
  /** Păstăile culese nu mai sunt pe plantă */
  const run = useMemo(() => {
    if (!harvest && !picked?.length) return grown;
    const blooms = grown.structure.blooms.filter((b) => (harvest ? b.fate !== "set" : !picked!.includes(podKey(b))));
    return { ...grown, structure: { ...grown.structure, blooms } };
  }, [grown, harvest, picked]);
  const pot = timelineOf(game);
  const light = potLight(pot, hour, steady);
  const soil = soilAt(game, hour);
  const growth = { ...growthAt(run, hour, steady ? 0 : 1), brightness: light };
  return (
    <Suspense fallback={<p className="scene-lesson-loading">Se încarcă scena…</p>}>
      <LabScene
        pots={[{ id: pot.id, label, plant: run.plant, growth, place: placeAt(game, hour), light, status, soilTint: SOIL_TINT[soil] }]}
        focus="all"
        onFocus={() => {}}
        daylight={sceneDaylight(hour, steady)}
        immersive={{
          insets,
          viewKey: `${game.seed}:${picking ? "pick" : ""}`,
          stakeLines: 1,
          headroom: 0.11,
          extra: (
            <>
              <HandLayer hand={hand} spots={SPOTS} soil={looseSoil(soil)} onPour={onPour} />
              {picking && <PodPicker plant={run.plant} growth={growth} sweep={picking.sweep} onPick={picking.onPick} />}
            </>
          ),
        }}
      />
    </Suspense>
  );
}
