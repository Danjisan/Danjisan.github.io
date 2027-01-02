import { lazy } from "react";
import LabTemplate from "./bench/LabTemplate";
import type { TemplateProps } from "./types";

const ArriveLab = lazy(() => import("./motion/ArriveProba"));

/** Template `arrive_lab`: „Când ajunge?”. Lecția e gata când ai așezat dreapta prin puncte și ai văzut sosirea. */
export default function ArriveLabTemplate(props: TemplateProps) {
  return <LabTemplate {...props} Lab={ArriveLab} />;
}
