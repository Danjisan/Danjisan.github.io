/**
 * Schema capitolelor din grădină (vezi docs/garden-lab-plan.md, „Lecțiile”).
 * Doar date: simularea e deterministă, deci un pas care pornește din ziua N
 * arată exact cum ar fi arătat ghivecele dacă rulai de la zero.
 */
import type { PlaceId, SoilId, WarmthId } from "../../../pages/lessons/templates/garden/engine/environment";
import type { Watering } from "../../../pages/lessons/templates/garden/engine/types";
import type { MicroZone } from "../../../pages/lessons/templates/garden/microscope/slides";

export interface PotSetup {
  id: string;
  place: PlaceId;
  soil?: SoilId;
  watering?: Watering;
  /** Pământul e uscat când pui sămânța (altfel e umed) */
  dry_soil?: boolean;
  /** Din ziua asta nu-l mai udă nimeni */
  dry_from_day?: number;
  /** Din ziua asta primește puțină apă */
  low_from_day?: number;
  /** Sol rece (lângă geam, iarna) sau încălzit; implicit cât e de cald în cameră */
  warmth?: WarmthId;
}

/** Ghivecele unui pas și ziua din care pornește timpul (ora 08:00). */
export interface LabSetup {
  pots: PotSetup[];
  day: number;
  /** Numele ghivecelor nu spun ce sol au; într-un pas de măsurare apare după ce elevul le măsoară pe toate */
  hide_soil?: boolean;
  /** Lângă fiecare ghiveci se numără florile, păstăile și boabele */
  count_blooms?: boolean;
}

/** Condiții verificate pe starea plantelor la sfârșitul pasului. */
export type GardenCondition =
  | { is: "alive"; pot: string }
  | { is: "dead"; pot: string }
  | { is: "min_chlorophyll"; pot: string; value: number }
  | { is: "max_chlorophyll"; pot: string; value: number }
  /** Cât a încolțit sămânța, 0..1 */
  | { is: "min_germination"; pot: string; value: number }
  | { is: "max_germination"; pot: string; value: number }
  /** Cât amidon mai are sămânța, 0..1 */
  | { is: "min_starch"; pot: string; value: number }
  | { is: "max_starch"; pot: string; value: number }
  | { is: "max_health"; pot: string; value: number }
  /** Cât de deschise sunt stomatele, 0..1 */
  | { is: "min_stomata"; pot: string; value: number }
  | { is: "max_stomata"; pot: string; value: number }
  /** Cât de pline de bacterii sunt nodozitățile, 0..1 */
  | { is: "min_nodulation"; pot: string; value: number }
  | { is: "max_nodulation"; pot: string; value: number }
  /** Cât de bine i-a mers florii care se vede la microscop, 0..1 (0 = nicio floare deschisă) */
  | { is: "min_flower"; pot: string; value: number }
  | { is: "max_flower"; pot: string; value: number }
  | { is: "min_pods"; pot: string; value: number }
  | { is: "max_pods"; pot: string; value: number }
  | { is: "min_seeds"; pot: string; value: number }
  /** Înălțimea deasupra solului, în cm */
  | { is: "min_height"; pot: string; value: number }
  | { is: "taller"; a: string; b: string };

/** Instrumentele se primesc din lecții, pe rând. */
export type ToolId = "luxmeter" | "moisture" | "ph" | "thermometer" | "microscope";
/** Instrumentele cu care măsori fiecare ghiveci (cip cu citirea lângă ghiveci). */
export type MeterId = Extract<ToolId, "luxmeter" | "moisture" | "ph" | "thermometer">;

export interface ConceptStep {
  kind: "concept";
  id: string;
  title?: string;
  /** Scurt: 1–2 fraze. Restul merge în `aside`. */
  text: string;
  aside?: string;
  /** Ghivece „vii” de privit (timpul stă pe loc) */
  lab?: LabSetup;
}

export interface PredictStep {
  kind: "predict";
  id: string;
  question: string;
  lab: LabSetup;
  options: { text: string; correct?: boolean }[];
  /** După alegere, timpul rulează până în ziua asta */
  run_to_day: number;
  /** Ce trebuie să fie adevărat la final, ca varianta corectă chiar să se vadă (verificat în teste) */
  truth: GardenCondition[];
  explain_after: string;
}

export interface MeasureStep {
  kind: "measure";
  id: string;
  /** Instrumentul primit acum; pasul e gata după ce măsori fiecare ghiveci */
  tool: MeterId;
  goal: string;
  lab: LabSetup;
  explain_after: string;
}

/** Elevul se uită la microscop la aceeași zonă din mai multe ghivece, apoi răspunde la o întrebare. */
export interface MicroscopeStep {
  kind: "microscope";
  id: string;
  goal: string;
  lab: LabSetup;
  zone: MicroZone;
  /** Ghivecele la care trebuie să se uite înainte să poată răspunde */
  look_at: string[];
  /** Ce să urmărească la microscop; până răspunde, ține locul explicației, ca elevul să deducă singur */
  look_for?: string;
  question: string;
  options: { text: string; correct?: boolean }[];
  /** Ce trebuie să fie adevărat în ziua pasului, ca imaginea să arate răspunsul corect (verificat în teste) */
  truth: GardenCondition[];
  explain_after: string;
}

/** Ce poate schimba elevul la un ghiveci, cât timp ceasul e oprit: locul, udarea, pământul sau căldura. */
export type ExperimentControl =
  | { kind: "place"; pot: string; options: PlaceId[] }
  | { kind: "watering"; pot: string; options: Watering[] }
  | { kind: "soil"; pot: string; options: SoilId[] }
  | { kind: "warmth"; pot: string; options: WarmthId[] };

export type ControlOption = ExperimentControl["options"][number];

export interface ExperimentStep {
  kind: "experiment";
  id: string;
  goal: string;
  lab: LabSetup;
  control: ExperimentControl;
  /** Instrumente pe care elevul le poate folosi la fiecare ghiveci înainte să pornească timpul */
  tools?: ToolId[];
  /** Ce poate privi la microscop, dacă îl are printre instrumente (implicit sămânța și frunza) */
  micro_zones?: MicroZone[];
  run_to_day: number;
  win: GardenCondition[];
  /** Dezvăluite pe rând, la cerere */
  hints: string[];
  explain_after: string;
  /** Când ajungi la final și nu ai reușit: primul mesaj al cărui `when` e adevărat, altfel `explain_fail` */
  fail_feedback?: { when: GardenCondition[]; text: string }[];
  explain_fail: string;
  /** O soluție: în ce zi și ce variantă din `control.options` alegi (doar pentru teste) */
  solution: { day: number; option: ControlOption };
}

export type GardenStep = ConceptStep | PredictStep | MeasureStep | MicroscopeStep | ExperimentStep;

export interface GardenMiniLesson {
  id: string;
  title: string;
  /** XP: 1 → 10, 2 → 20, 3 → 30 */
  difficulty: 1 | 2 | 3;
  steps: GardenStep[];
  /** Ce ai învățat — o frază, la final */
  summary: string;
  /** Instrumentele care rămân la tine după ce termini */
  unlocksTools?: ToolId[];
}

export interface GardenChapter {
  id: string;
  title: string;
  intro: string;
  lessons: GardenMiniLesson[];
}
