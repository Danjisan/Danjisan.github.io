/**
 * Motorul v2 al grădinii (vezi docs/garden-lab-plan.md, „Simularea (v2)”).
 * Doar date și funcții pure: timpul vine din afară (ceas virtual), nu din `new Date()`.
 */

/** Manual = doar evenimentele de udare; altfel ghiveciul se udă singur în fiecare dimineață. */
export type WateringRegime = "manual" | "low" | "normal" | "high";

/**
 * Regimurile completează pământul până la o țintă. Un număr = atâția ml în fiecare dimineață,
 * oricât de ud e deja pământul: prea puțin îl usucă treptat, prea mult îl îmbibă.
 */
export type Watering = WateringRegime | number;

/** Condițiile unui ghiveci. Se pot schimba pe parcurs prin evenimente. */
export interface Environment {
  /** Intensitatea luminii la amiază, 0..1 (1 = soare direct) */
  light: number;
  /** Ore de lumină pe zi */
  photoperiodH: number;
  /** De unde vine lumina: 0 = de sus, 1 = dintr-o parte (ex. fereastra) */
  lightSide: number;
  /** Media zilnică, °C */
  airTempC: number;
  /** Media zilnică, °C */
  soilTempC: number;
  /** Cât urcă ziua / coboară noaptea aerul față de medie, °C */
  tempSwingC: number;
  soilPH: number;
  watering: Watering;
}

export type PlantStatus = "growing" | "stressed" | "mature" | "harvested" | "dead";

export interface PlantState {
  /** 0..1, aceeași scară ca `growth_progress` și GROWTH_STAGES */
  stage: number;
  /** 0..1; la 1 sămânța a germinat */
  germination: number;
  heightCm: number;
  /** 0..1 → culoarea frunzelor și cloroplastele de la microscop */
  chlorophyll: number;
  /** 0..1; mic = plantă ofilită */
  turgor: number;
  stomataOpen: number;
  rootVigor: number;
  nodulation: number;
  /** Rezerva din cotiledoane, 1 → 0 */
  starchReserve: number;
  /** Hrana produsă prin fotosinteză și încă nefolosită, 0..1 */
  energy: number;
  /** Lumina medie din ultimele ~2 zile, 0..1 */
  recentLight: number;
  /** 0..1, cât din tulpină a crescut „întinsă” din lipsă de lumină */
  etiolation: number;
  soilMoisture: number;
  health: number;
  status: PlantStatus;
}

/** Răspuns 0..1: 0 sub `min` și peste `max`, 1 între `optLow` și `optHigh`, liniar între ele. */
export interface Trapezoid {
  min: number;
  optLow: number;
  optHigh: number;
  max: number;
}

/** Cum răspunde o specie la mediu. Valorile sunt orientative și se calibrează după joc. */
export interface SpeciesCurves {
  germinationSoilTemp: Trapezoid;
  germinationMoisture: Trapezoid;
  /** Ore până la germinare în condiții optime */
  germinationHours: number;
  growthAirTemp: Trapezoid;
  /** Umiditatea solului pentru creștere; peste `optHigh` rădăcinile duc lipsă de aer */
  moisture: Trapezoid;
  /** pH-ul la care se formează nodozitățile (azotul) */
  soilPH: Trapezoid;
  /** Zile de la germinare la maturitate, în condiții optime */
  daysToMature: number;
  /** Înălțimea la maturitate a unei plante crescute la lumină */
  maxHeightCm: number;
  /** De câte ori mai lungă crește tulpina la întuneric complet */
  etiolationStretch: number;
}
