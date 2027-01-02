import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";

/** Probele pentru „Primul circuit” în 3D, instrumentele grădinii, chimia și resortul, sub /proba/. Doar la `npm run dev` (vezi ruta din App.tsx). */

const Wires = lazy(() => import("./Circuit3DProbaPage"));
const Pieces = lazy(() => import("./pieces/PiecesProbaPage"));
const Lesson = lazy(() => import("./lesson/BatteryLessonPage"));
const Chapter = lazy(() => import("./ChapterProbaPage"));
const Tools = lazy(() => import("../garden/lessons/ToolsProbaPage"));
const Sodium = lazy(() => import("../chemistry/SodiumProbaPage"));
const Spring = lazy(() => import("../mechanics/SpringProbaPage"));
const Electrons = lazy(() => import("../chemistry/shells/ElectronsProbaPage"));
const Index = lazy(() => import("../bench/ProbaIndexPage"));
const Density = lazy(() => import("../physics/DensityProba"));
const Weight = lazy(() => import("../physics/WeightProba"));
const Dynamo = lazy(() => import("../physics/DynamoProba"));
const Friction = lazy(() => import("../physics/FrictionProba"));
const Arrive = lazy(() => import("../motion/ArriveProba"));
const Salt = lazy(() => import("../chemistry/salt/SaltProba"));
const Conduct = lazy(() => import("../chemistry/conduct/ConductProba"));
const Pond = lazy(() => import("../biology/PondProba"));
const Mould = lazy(() => import("../biology/MouldProba"));
const Delta = lazy(() => import("../biology/DeltaProba"));

export default function ProbaRoutes() {
  return (
    <Suspense fallback={null}>
      <Routes>
        <Route path="circuit-3d" element={<Wires />} />
        <Route path="piese-3d" element={<Pieces />} />
        <Route path="lectie-3d" element={<Lesson />} />
        <Route path="capitol" element={<Chapter />} />
        <Route path="instrumente" element={<Tools />} />
        <Route path="sodiu" element={<Sodium />} />
        <Route path="resort" element={<Spring />} />
        <Route path="electroni" element={<Electrons />} />
        <Route index element={<Index />} />
        <Route path="densitate" element={<Density />} />
        <Route path="greutate" element={<Weight />} />
        <Route path="dinamometru" element={<Dynamo />} />
        <Route path="frecare" element={<Friction />} />
        <Route path="ajunge" element={<Arrive />} />
        <Route path="sare" element={<Salt />} />
        <Route path="curent" element={<Conduct />} />
        <Route path="balta" element={<Pond />} />
        <Route path="mucegai" element={<Mould />} />
        <Route path="delta" element={<Delta />} />
      </Routes>
    </Suspense>
  );
}
