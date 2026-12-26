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
  /** Pe eticheta ghiveciului; fără el apare locul */
  name?: string;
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
  /** Ce se schimbă mai târziu, din ziua dată (ex. cineva a început să-l ude prea mult) */
  later?: { day: number; place?: PlaceId; soil?: SoilId; watering?: Watering; warmth?: WarmthId }[];
}

/** Ghivecele unui pas și ziua din care pornește timpul (ora 08:00). */
export interface LabSetup {
  pots: PotSetup[];
  day: number;
  /** Eticheta arată doar litera ghiveciului, nu locul sau udarea: în „Detectivul” ar da răspunsul */
  hide_names?: boolean;
  /** Eticheta arată ce a rodit planta (flori, păstăi, boabe), nu înălțimea */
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
  /** Umiditatea pământului, 0..1; la o plantă moartă rămâne cea din ziua în care a murit */
  | { is: "max_moisture"; pot: string; value: number }
  | { is: "min_health"; pot: string; value: number }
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
  /** Ghivece „vii” de privit (timpul stă pe loc) */
  lab: LabSetup;
  /**
   * `spot`: punctul de pe plantă care, atins, schimbă textul din bulă („Știai că?”).
   * Cu `lens` deschide microscopul, iar elevul merge mai departe abia după ce s-a uitat.
   */
  scene: Omit<SceneCopy, "explain"> & { spot?: SceneSpot & { lens?: boolean } };
}

export interface PredictStep {
  kind: "predict";
  id: string;
  lab: LabSetup;
  /** `pot`: când elevul atinge ghiveciul în scenă, butonul acestui răspuns iese în evidență */
  options: { text: string; correct?: boolean; pot?: string }[];
  /** După alegere, timpul rulează până în ziua asta */
  run_to_day: number;
  /** Ce trebuie să fie adevărat la final, ca varianta corectă chiar să se vadă (verificat în teste) */
  truth: GardenCondition[];
  /** `why`: după răspuns, punctul de pe plante care arată la microscop de ce s-a întâmplat așa; `invite` îl anunță */
  scene: SceneCopy & { why?: SceneSpot & { invite: string } };
}

/** Un punct galben pe plantă și ce spune bula după ce e atins. */
export interface SceneSpot {
  zone: MicroZone;
  /** Pentru cititoarele de ecran */
  label: string;
  text: string;
  /** Continuarea textului, îngroșată */
  strong?: string;
}

/** Textele scurte din bula de deasupra scenei (3–4 rânduri pe telefon). */
export interface SceneCopy {
  lead: string;
  /** Întrebarea sau ce are de făcut, îngroșat */
  ask?: string;
  /** După ce a răspuns, a măsurat sau a reușit */
  explain: string;
}

export interface MeasureStep {
  kind: "measure";
  id: string;
  /** Instrumentul primit acum; pasul e gata după ce măsori fiecare ghiveci */
  tool: MeterId;
  lab: LabSetup;
  scene: SceneCopy;
}

/** Elevul se uită la microscop la aceeași zonă din mai multe ghivece, apoi răspunde la o întrebare. */
export interface MicroscopeStep {
  kind: "microscope";
  id: string;
  lab: LabSetup;
  zone: MicroZone;
  /** Ghivecele la care trebuie să se uite înainte să poată răspunde */
  look_at: string[];
  options: { text: string; correct?: boolean }[];
  /** Ce trebuie să fie adevărat în ziua pasului, ca imaginea să arate răspunsul corect (verificat în teste) */
  truth: GardenCondition[];
  /** `look`: înainte să deschidă lentila; `lead` și `ask`: cu lentila deschisă */
  scene: SceneCopy & { look: string };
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
  lab: LabSetup;
  control: ExperimentControl;
  /** Instrumente pe care elevul le poate folosi la fiecare ghiveci înainte să pornească timpul */
  tools?: ToolId[];
  /** Ce poate privi la microscop, dacă îl are printre instrumente (implicit sămânța și frunza) */
  micro_zones?: MicroZone[];
  run_to_day: number;
  win: GardenCondition[];
  /** Când ajungi la final și nu ai reușit: primul mesaj al cărui `when` e adevărat, altfel `explain_fail` */
  fail_feedback?: { when: GardenCondition[]; text: string }[];
  explain_fail: string;
  /** O soluție: în ce zi și ce variantă din `control.options` alegi (doar pentru teste) */
  solution: { day: number; option: ControlOption };
  scene: SceneCopy & {
    /** Dezvăluite pe rând, la cerere */
    hints: string[];
    /** Primele cuvinte când reușește; implicit „Ai salvat-o!” */
    won?: string;
  };
}

/** Ce poate să o doară pe plantă, în „Detectivul de plante”. */
export type CauseId = "light" | "dry" | "wet" | "acid" | "cold";

/**
 * O plantă suferă: elevul o cercetează cu instrumentele, alege cauza, apoi o tratează ca într-un experiment.
 * Variantele de cauză sunt mereu toate cele din `CauseId`, ca elevul să nu ghicească din listă.
 */
export interface DiagnoseStep extends Omit<ExperimentStep, "kind" | "scene"> {
  kind: "diagnose";
  /** Ce se vede la plantă, când începe cazul */
  goal: string;
  /** Dezvăluite pe rând, la cerere */
  hints: string[];
  /** După ce planta și-a revenit */
  explain_after: string;
  /** Ghiveciul bolnav */
  pot: string;
  /** Câte măsurători are elevul până găsește cauza (un aparat la un ghiveci = una); microscopul e liber */
  measurements: number;
  /** Una sau, în cazul greu, două cauze (nu mai multe: textul spune „Sunt două cauze”); elevul le găsește pe toate */
  causes: CauseId[];
  /** Când sunt două cauze: al doilea tratament, cu soluția lui (doar pentru teste) */
  second_control?: ExperimentControl;
  second_solution?: { day: number; option: ControlOption };
  /** Ce trebuie să fie adevărat în ziua pasului, ca simptomul să se vadă (verificat în teste) */
  symptom: GardenCondition[];
  /** Apare după ce elevul a găsit cauza, înainte să o trateze */
  explain_cause: string;
  /** Ce are de făcut cu ea și cum trebuie să fie la final */
  treat: string;
  /** Regulile învățate în lecțiile de dinainte; aparatele arată doar cifre, iar elevul le judecă cu carnetul */
  notebook: { from: string; tool: MeterId; text: string }[];
}

export type GardenStep = ConceptStep | PredictStep | MeasureStep | MicroscopeStep | ExperimentStep | DiagnoseStep;

export interface GardenMiniLesson {
  id: string;
  title: string;
  /** XP: 1 → 10, 2 → 20, 3 → 30 */
  difficulty: 1 | 2 | 3;
  steps: GardenStep[];
  /** Instrumentele care rămân la tine după ce termini */
  unlocksTools?: ToolId[];
  /** Ecranul de final: plantele la sfârșit și ce ai învățat, pe scurt */
  scene_end: { lab: LabSetup; text: string };
}

export interface GardenChapter {
  id: string;
  title: string;
  intro: string;
  lessons: GardenMiniLesson[];
}
