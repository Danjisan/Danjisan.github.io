import { lazy } from "react";
import LabTemplate from "./bench/LabTemplate";
import type { TemplateProps } from "./types";

const FrictionLab = lazy(() => import("./physics/FrictionProba"));

/** Template `friction_lab`: „Frecarea”. Lecția e gata când ai măsurat corect toate cele cinci situații. */
export default function FrictionLabTemplate(props: TemplateProps) {
  return <LabTemplate {...props} Lab={FrictionLab} />;
}
