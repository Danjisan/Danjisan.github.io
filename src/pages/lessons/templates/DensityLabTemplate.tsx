import { lazy } from "react";
import LabTemplate from "./bench/LabTemplate";
import type { TemplateProps } from "./types";

const DensityLab = lazy(() => import("./physics/DensityProba"));

/** Template `density_lab`: „Din ce metal e fiecare corp?”. Lecția e gata când afli toate cele trei metale. */
export default function DensityLabTemplate(props: TemplateProps) {
  return <LabTemplate {...props} Lab={DensityLab} />;
}
