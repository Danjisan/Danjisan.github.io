import { lazy } from "react";
import LabTemplate from "./bench/LabTemplate";
import type { TemplateProps } from "./types";

const SpringLab = lazy(() => import("./mechanics/SpringProbaPage"));

/** Template `spring_lab`: „Cât cântărește pachetul?”. Lecția e gata când afli masa pachetului. */
export default function SpringLabTemplate(props: TemplateProps) {
  return <LabTemplate {...props} Lab={SpringLab} />;
}
