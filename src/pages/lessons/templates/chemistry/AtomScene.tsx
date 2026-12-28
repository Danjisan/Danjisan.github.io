import { useEffect, useMemo, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import SceneCanvas from "../../../../components/media/SceneCanvas";
import { MathUtils, Vector3, type PerspectiveCamera } from "three";
import Atoms3D from "./Atoms3D";
import Burst3D from "./Burst3D";
import Fire3D from "./Fire3D";
import { closeToFire } from "./fireCloud";
import { closeAt, storyOf } from "./atomStory";
import type { Insets, Orbit } from "./LabScene";
import { smooth, type Setup } from "./sodiumModel";
import type { Tale } from "./useAtomStory";
import type { PanZoom } from "./usePanZoom";

/** Marginea bucății de sodiu, mărită până se văd atomii. Camera se apropie singură de prima pereche, apoi se trage înapoi. */

const FOV = 26;
/** Ce trebuie să încapă: toată bucata cu apa, sau prima pereche */
const WHOLE = { look: new Vector3(0, -0.1, 0), width: 14.6, height: 22.4 };
const PAIR = { look: new Vector3(0, -1, 3), width: 10, height: 9.4 };
/** Explozia: bucata sus, apa jos, văzute de departe tot timpul */
const BLAST = { look: new Vector3(0, 2.6, 0), width: 27, height: 23.5 };
/** Focul: toate grupele, apoi doar cea din mijloc */
const FLAME = { look: new Vector3(0, 0, 0), width: 16, height: 17.6 };
const SPARK = { look: new Vector3(0, 0, 0), width: 8.4, height: 7.6 };
const ELEVATION = 0.1;

function Rig({ tale, setup, time, orbit, lens, insets, playing, onTick }: { tale: Tale; setup: Setup; time: RefObject<number>; lens: RefObject<PanZoom>; orbit: RefObject<Orbit>; insets: Insets; playing: boolean; onTick: (dt: number) => void }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const story = useMemo(() => storyOf(setup), [setup]);
  const look = useMemo(() => new Vector3(), []);
  useEffect(() => invalidate(), [playing, insets, size, setup, invalidate]);
  useFrame((_, dt) => {
    if (playing) {
      onTick(Math.min(dt, 0.05));
      invalidate();
    }
    const [whole, close, k] = tale === "burst" ? [BLAST, BLAST, 0] : tale === "fire" ? [FLAME, SPARK, closeToFire(time.current)] : [WHOLE, PAIR, smooth(0, 1, closeAt(story, time.current))];
    const free = Math.max(140, size.height - insets.top - insets.bottom);
    const fit = (view: typeof WHOLE) => Math.min(free / view.height, size.width / view.width);
    // Pe logaritm, ca apropierea să pară la fel de repede tot drumul
    const fitted = Math.exp(MathUtils.lerp(Math.log(fit(whole)), Math.log(fit(close)), k));
    const perUnit = fitted * lens.current.zoom;
    look.lerpVectors(whole.look, close.look, k);
    const elevation = ELEVATION + orbit.current.elevation;
    const { azimuth } = orbit.current;
    const distance = size.height / 2 / Math.tan(MathUtils.degToRad(FOV / 2)) / perUnit;
    camera.position.set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation)).multiplyScalar(distance).add(look);
    camera.lookAt(look);
    // Mutat cu degetul: camera alunecă pe planul ecranului
    camera.translateX(-lens.current.x / fitted);
    camera.translateY(lens.current.y / fitted);
    camera.setViewOffset(size.width, size.height, 0, -(insets.top - insets.bottom) / 2, size.width, size.height);
    camera.updateMatrixWorld();
  }, -1);
  return null;
}

export default function AtomScene({ tale, setup, time, orbit, lens, insets, playing, onTick }: {
  tale: Tale;
  setup: Setup;
  /** Timpul poveștii */
  time: RefObject<number>;
  orbit: RefObject<Orbit>;
  lens: RefObject<PanZoom>;
  insets: Insets;
  playing: boolean;
  onTick: (dt: number) => void;
}) {
  return (
    <SceneCanvas camera={{ fov: FOV, near: 0.5, far: 300 }} frameloop="demand">
      <Rig tale={tale} setup={setup} time={time} orbit={orbit} lens={lens} insets={insets} playing={playing} onTick={onTick} />
      <hemisphereLight args={["#ffffff", "#4c7482", 2.2]} />
      <directionalLight position={[-6, 10, 12]} intensity={2.2} />
      {tale === "burst" ? <Burst3D time={time} /> : tale === "fire" ? <Fire3D time={time} /> : <Atoms3D setup={setup} time={time} />}
    </SceneCanvas>
  );
}
