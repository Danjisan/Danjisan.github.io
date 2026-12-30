import { lazy } from "react";
import LabTemplate from "./bench/LabTemplate";
import type { TemplateProps } from "./types";

const WeightLab = lazy(() => import("./physics/WeightProba"));

/** Template `weight_lab`: „Masă și greutate”. Lecția e gata când tabelul e corect pe Pământ, pe Lună și pe Marte. */
export default function WeightLabTemplate(props: TemplateProps) {
  return <LabTemplate {...props} Lab={WeightLab} />;
}
