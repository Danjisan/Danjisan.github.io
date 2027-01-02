import { lazy, type ComponentType, type LazyExoticComponent } from "react";
import MiniLessonPlayer, { type MiniLessonPlayerProps } from "../circuit/components/MiniLessonPlayer";
import SceneGuard from "./SceneGuard";

/** Mini-lecțiile trecute în 3D. Celelalte folosesc încă MiniLessonPlayer, până le vine rândul. */
const LESSONS_3D: Record<string, LazyExoticComponent<ComponentType<MiniLessonPlayerProps>> | undefined> = {
  "c1-bateria": lazy(() => import("./lesson/BatteryLesson")),
  "c1-inchis-deschis": lazy(() => import("./lantern/LanternLesson")),
  "c1-intrerupator": lazy(() => import("./lamp/LampLesson")),
  "c1-led-sens": lazy(() => import("./bike/BikeLesson")),
  "c1-rezistor": lazy(() => import("./limit/LimitLesson")),
  "c1-singur": lazy(() => import("./own/OwnLesson")),
};

export default function LessonPlayer(props: MiniLessonPlayerProps) {
  const Lesson3D = LESSONS_3D[props.lesson.id];
  if (!Lesson3D) return <MiniLessonPlayer {...props} />;
  return (
    <SceneGuard onExit={props.onExit}>
      <Lesson3D {...props} />
    </SceneGuard>
  );
}
