import { lazy } from "react";
import LabTemplate from "./bench/LabTemplate";
import type { TemplateProps } from "./types";

const DynamoLab = lazy(() => import("./physics/DynamoProba"));

/** Template `dynamo_lab`: „Construiește un dinamometru”. Lecția e gata când citești corpul pe scala ta. */
export default function DynamoLabTemplate(props: TemplateProps) {
  return <LabTemplate {...props} Lab={DynamoLab} />;
}
