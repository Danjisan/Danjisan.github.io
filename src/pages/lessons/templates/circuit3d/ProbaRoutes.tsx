import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";

/** Probele pentru „Primul circuit” în 3D, instrumentele grădinii și chimia, sub /proba/. Doar la `npm run dev` (vezi ruta din App.tsx). */

const Wires = lazy(() => import("./Circuit3DProbaPage"));
const Pieces = lazy(() => import("./pieces/PiecesProbaPage"));
const Lesson = lazy(() => import("./lesson/BatteryLessonPage"));
const Chapter = lazy(() => import("./ChapterProbaPage"));
const Tools = lazy(() => import("../garden/lessons/ToolsProbaPage"));
const Sodium = lazy(() => import("../chemistry/SodiumProbaPage"));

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
      </Routes>
    </Suspense>
  );
}
