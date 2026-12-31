import { Component, lazy, Suspense, type ComponentType, type ReactNode } from "react";
import type { SceneParams } from "./sceneUrl";
import "./scenes.css";

/** Scenele din întrebările Lumii Online, făcute din aceleași piese ca lecțiile. Fiecare grup se încarcă separat. */

export interface SceneProps {
  params: SceneParams;
  /** S-a dat răspunsul: scena arată ce s-a întâmplat */
  after: boolean;
}
type Scene = ComponentType<SceneProps>;

const bench = () => import("./BenchScenes");
const circuit = () => import("./CircuitScenes");
const garden = () => import("./GardenScenes");
const sodium = () => import("./SodiumScene");

/** `questions/build.py` din colabme-server citește de aici numele: câte unul pe rând, între ghilimele. */
const SCENES: Record<string, Scene> = {
  "resort": lazy(() => bench().then((m) => ({ default: m.SpringScene }))),
  "densitate": lazy(() => bench().then((m) => ({ default: m.DensityScene }))),
  "balanta": lazy(() => bench().then((m) => ({ default: m.BalanceScene }))),
  "dinamometru": lazy(() => bench().then((m) => ({ default: m.MeterScene }))),
  "semne": lazy(() => bench().then((m) => ({ default: m.MarksScene }))),
  "frecare": lazy(() => bench().then((m) => ({ default: m.FrictionScene }))),

  "led-fara-rezistor": lazy(() => circuit().then((m) => ({ default: m.BurnScene }))),
  "fir-lipsa": lazy(() => circuit().then((m) => ({ default: m.MissingWireScene }))),
  "led-invers": lazy(() => circuit().then((m) => ({ default: m.ReversedScene }))),
  "potentiometru": lazy(() => circuit().then((m) => ({ default: m.PotScene }))),
  "rezistor": lazy(() => circuit().then((m) => ({ default: m.ResistorScene }))),

  "microscop": lazy(() => garden().then((m) => ({ default: m.LensScene }))),
  "ghivece": lazy(() => garden().then((m) => ({ default: m.PotsScene }))),

  "sodiu": lazy(() => sodium().then((m) => ({ default: m.SodiumScene }))),
};
export const SCENE_NAMES = Object.keys(SCENES);

/** Fără 3D pe dispozitiv (sau cu un nume greșit), rămâne descrierea scenei. */
class SceneBoundary extends Component<{ alt: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <p className="quiz-scene-alt">{this.props.alt}</p> : this.props.children;
  }
}

export default function QuizScene({ name, params, after, alt }: SceneProps & { name: string; alt: string }) {
  const Shown = SCENES[name];
  if (!Shown) return <p className="quiz-scene-alt">{alt}</p>;
  return (
    <SceneBoundary alt={alt}>
      <Suspense fallback={null}><Shown params={params} after={after} /></Suspense>
    </SceneBoundary>
  );
}
