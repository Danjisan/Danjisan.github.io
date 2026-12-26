import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";

/** Probele pentru „Primul circuit” în 3D, sub /proba/. Doar la `npm run dev` (vezi ruta din App.tsx). */

const Wires = lazy(() => import("./Circuit3DProbaPage"));
const Pieces = lazy(() => import("./pieces/PiecesProbaPage"));
const Lantern = lazy(() => import("./lantern/LanternProbaPage"));
const Lesson = lazy(() => import("./lesson/BatteryLessonPage"));
const Chapter = lazy(() => import("./ChapterProbaPage"));

export default function ProbaRoutes() {
  return (
    <Suspense fallback={null}>
      <Routes>
        <Route path="circuit-3d" element={<Wires />} />
        <Route path="piese-3d" element={<Pieces />} />
        <Route path="lanterna-3d" element={<Lantern />} />
        <Route path="lectie-3d" element={<Lesson />} />
        <Route path="capitol" element={<Chapter />} />
      </Routes>
    </Suspense>
  );
}
