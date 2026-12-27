/**
 * Ce arată microscopul pentru fiecare parte a plantei, generat din starea ei (vezi docs/garden-lab-plan.md,
 * „Microscopul”). Funcții pure: aceeași stare dă mereu același desen. Celulele au poziții fixe; se schimbă doar
 * ce e în ele, ca desenul să nu „tremure” când trece timpul.
 */
import { BLOOM, type Bloom } from "../engine/blooms";
import { clamp01 } from "../engine/curves";
import type { PlantStructure } from "../engine/structure";
import type { PlantState } from "../engine/types";
import type { Magnification, Point, Shape } from "./draw";
import { flowerSlide } from "./flowerSlides";
import { leaf100, leaf400, stomataSlide } from "./leafSlides";
import { noduleSlide, rootSlide } from "./rootSlides";
import { seedSlide, type SeedState } from "./seedSlides";

export type { Magnification, Point, Shape } from "./draw";

export type MicroZone = "seed" | "root" | "nodule" | "leaf" | "stomata" | "flower" | "pod";

export const MAGNIFICATIONS: Magnification[] = [100, 400];
/** Ordinea butoanelor, de jos în sus pe plantă */
export const MICRO_ZONES: MicroZone[] = ["seed", "root", "nodule", "leaf", "stomata", "flower", "pod"];
export const ZONE_LABEL: Record<MicroZone, string> = {
  seed: "Sămânța",
  root: "Vârful rădăcinii",
  nodule: "Nodozitatea",
  leaf: "Frunza",
  stomata: "Stomatele",
  flower: "Floarea",
  pod: "Bobul din păstaie",
};

export const FIELD_COLOR = "#f3f1e4";

/** Tot ce contează pentru desene; în afară de `plant`, 0..1 fiecare. */
export interface SlideInput {
  /** Numărul plantei: aceeași plantă are mereu aceleași celule, alta le are altfel așezate */
  plant: number;
  chlorophyll: number;
  starchReserve: number;
  turgor: number;
  stomataOpen: number;
  rootVigor: number;
  soilMoisture: number;
  nodulation: number;
  germination: number;
  health: number;
  /** Cât de bine i-a mers florii la care ne uităm */
  flower: number;
  /** Cât s-a umplut bobul la care ne uităm */
  fill: number;
}

/** Floarea sau păstaia la care se uită microscopul: cea mai reușită. */
export function shownBloom(blooms: Bloom[], what: "flower" | "pod"): Bloom | undefined {
  const isFlower = what === "flower";
  const fits = (b: Bloom) => (isFlower ? b.fate === "open" && b.age >= BLOOM.opens - 0.5 : b.fate === "set" && b.length > 0.3);
  const score = (b: Bloom) => (isFlower ? b.quality : b.fill + 0.1 * b.length);
  return blooms.filter(fits).reduce<Bloom | undefined>((best, b) => (!best || score(b) > score(best) ? b : best), undefined);
}

export function slideInputOf(plant: PlantState, structure: PlantStructure): SlideInput {
  // Rotunjit, ca desenul să nu se refacă la fiecare oră simulată pentru diferențe invizibile.
  const round = (n: number) => Math.round(clamp01(n) * 50) / 50;
  const alive = plant.status === "dead" ? 0 : 1;
  const { blooms } = structure;
  return {
    plant: structure.seed,
    chlorophyll: round(plant.chlorophyll),
    starchReserve: round(plant.starchReserve),
    turgor: round(plant.turgor * alive),
    stomataOpen: round(plant.stomataOpen * alive),
    rootVigor: round(plant.rootVigor * alive),
    soilMoisture: round(plant.soilMoisture),
    nodulation: round(plant.nodulation),
    germination: round(plant.germination),
    health: round(plant.health),
    flower: round(shownBloom(blooms, "flower")?.quality ?? 0),
    fill: round(shownBloom(blooms, "pod")?.fill ?? 0),
  };
}

/** Sămânța uscată așteaptă; cu apă se umflă și pornește, iar înecată rămâne fără aer și putrezește. */
function seedState(input: SlideInput): SeedState {
  return {
    starch: input.starchReserve,
    // După germinare cotiledoanele iau apa din plantă, nu direct din pământ.
    wet: input.germination >= 1 ? 1 : clamp01((input.soilMoisture - 0.12) / 0.15),
    digest: Math.max(clamp01((input.germination - 0.4) / 0.6) * 0.5, 1 - input.starchReserve),
    rot: clamp01((input.soilMoisture - 0.7) / 0.1) * clamp01((1 - input.health) * 1.4),
  };
}

/** Cât se poate muta centrul imaginii: [stânga-dreapta, în sus, în jos]. Până la 140 e desen (`REACH`); la frunză, floare și nodozitate se poate ieși puțin și pe lângă ele. */
const ROOM: Record<MicroZone, Record<Magnification, [number, number, number]>> = {
  seed: { 100: [140, 140, 140], 400: [140, 140, 140] },
  root: { 100: [140, 140, 140], 400: [140, 140, 140] },
  nodule: { 100: [70, 70, 70], 400: [140, 140, 140] },
  leaf: { 100: [140, 60, 60], 400: [140, 90, 110] },
  stomata: { 100: [140, 140, 140], 400: [140, 140, 140] },
  flower: { 100: [140, 60, 60], 400: [140, 60, 140] },
  pod: { 100: [140, 140, 140], 400: [140, 140, 140] },
};

/** Centrul cerut, ținut între marginile desenului. */
export function clampCentre(zone: MicroZone, mag: Magnification, [x, y]: Point): Point {
  const [side, up, down] = ROOM[zone][mag];
  return [Math.max(-side, Math.min(side, x)), Math.max(-up, Math.min(down, y))];
}

export function slideShapes(zone: MicroZone, mag: Magnification, input: SlideInput): Shape[] {
  switch (zone) {
    case "seed":
      return seedSlide(input.plant, mag, seedState(input));
    case "root":
      return rootSlide(input.plant, mag, input.rootVigor, input.soilMoisture);
    case "nodule":
      return noduleSlide(input.plant, mag, input.nodulation);
    case "leaf":
      return mag === 100 ? leaf100(input.plant, input.chlorophyll) : leaf400(input.plant, input.chlorophyll, input.turgor);
    case "stomata":
      return stomataSlide(input.plant, mag, input.stomataOpen, input.chlorophyll);
    case "flower":
      return flowerSlide(input.plant, mag, input.flower);
    case "pod":
      return seedSlide(input.plant, mag, { starch: input.fill, wet: 1, digest: 0, rot: 0 });
  }
}

/** Pe scurt (pentru comparația dintre două ghivece), apoi cu explicație. */
type Reading = [level: string, caption: string];

function readSeed(input: SlideInput): Reading {
  const { wet, rot } = seedState(input);
  const s = input.starchReserve;
  if (rot > 0.25) return ["putrezește", "Pământul e plin de apă, iar sămânța nu mai are aer: bacteriile o strică."];
  if (wet < 0.5 && input.germination > 0.1) return ["pornită, apoi uscată", "Sămânța pornise, dar pământul s-a uscat: celulele s-au strâns la loc și totul s-a oprit."];
  if (wet < 0.5) return ["uscată, în așteptare", "Celulele sunt uscate și strânse. Sămânța așteaptă apa; fără ea nu pornește."];
  if (input.germination < 0.4) return ["umflată, plină de amidon", "A intrat apa și celulele s-au umflat. Amidonul e încă neatins."];
  if (input.germination < 1) return ["pornește: începe să folosească amidonul", "Sămânța s-a trezit: gropițele din granule (la ×400) arată că amidonul începe să devină zahăr."];
  if (s >= 0.66) return ["plină de amidon", "Celulele sunt pline de amidon: rezerva de hrană din care trăiește răsadul."];
  if (s >= 0.33) return ["amidon pe jumătate", "Răsadul a consumat cam jumătate din rezerva de amidon."];
  if (s > 0.05) return ["aproape fără amidon", "Aproape tot amidonul s-a consumat: rezerva e pe terminate."];
  return ["fără amidon", "Amidonul s-a terminat: de acum planta trăiește doar din ce își face singură."];
}

function readRoot({ rootVigor, soilMoisture }: SlideInput): Reading {
  if (rootVigor >= 0.6) return ["mulți perișori", "Mulți perișori printre firele de pământ: pe aici intră apa. În vârf celulele se divid și rădăcina crește."];
  if (soilMoisture > 0.75) return ["sufocată de apă", "Pământul e plin de apă și rădăcina nu mai are aer: are puțini perișori, iar celulele aproape nu se mai divid."];
  if (soilMoisture < 0.35) return ["puțini perișori, pământ uscat", "Printre firele de pământ e puțină apă: rădăcina are puțini perișori și crește încet."];
  return ["perișori puțini", "Rădăcina are puțini perișori acum; cu apă și aer în pământ apar mai mulți."];
}

function readNodule({ nodulation }: SlideInput): Reading {
  if (nodulation >= 0.65) return ["roz, plină de bacterii", "Celulele roz sunt pline de bacterii Rhizobium: ele iau azotul din aer și îl dau plantei, iar planta le dă zahăr."];
  if (nodulation >= 0.4) return ["bacterii în unele celule", "Bacteriile s-au așezat în unele celule. Nodozitatea dă deja azot, dar nu cât poate."];
  return ["palidă, cu puține bacterii", "Puține celule cu bacterii și aproape deloc roz: planta primește puțin azot. Poate e devreme, solul nu le priește sau planta are prea puțină lumină ca să le hrănească."];
}

function readLeaf({ turgor, chlorophyll }: SlideInput): Reading {
  if (turgor < 0.5) return ["celule fără apă", "Celulele au pierdut apă: conținutul lor s-a strâns de la perete (se vede la ×400). De asta se lasă frunza."];
  if (chlorophyll >= 0.6) return ["multe cloroplaste verzi", "Multe cloroplaste verzi: frunza prinde lumina și își face hrana."];
  if (chlorophyll >= 0.25) return ["puține cloroplaste", "Cloroplaste puține și deschise la culoare: frunza își face greu hrana."];
  return ["aproape fără cloroplaste verzi", "Aproape fără cloroplaste verzi: frunza nu poate prinde lumina."];
}

function readStomata({ turgor, stomataOpen }: SlideInput): Reading {
  if (turgor < 0.5) return ["închise, ca să nu piardă apă", "Planta nu mai are destulă apă și a închis stomatele, ca să n-o piardă pe toată. Dar așa nu mai intră nici dioxidul de carbon."];
  if (stomataOpen >= 0.5) return ["deschise", "Stomatele sunt deschise: intră dioxidul de carbon și ies oxigenul și vaporii de apă."];
  if (stomataOpen >= 0.2) return ["puțin deschise", "Stomatele sunt doar puțin deschise: planta face economie de apă."];
  return ["închise, fără lumină", "Fără lumină frunza nu are nevoie de dioxid de carbon: stomatele stau aproape închise."];
}

function readFlower({ flower }: SlideInput): Reading {
  if (flower >= 0.65) return ["polenul a încolțit", "Grăunțele de polen au scos tuburi până la ovule: floarea are șanse mari să facă o păstaie cu multe boabe."];
  if (flower >= 0.3) return ["o parte din polen a încolțit", "Doar o parte din polen a încolțit: păstaia ar avea puține boabe, sau floarea poate cădea."];
  return ["polen neîncolțit", "Polenul s-a uscat fără să încolțească: cel mai probabil floarea cade."];
}

function readPod({ fill }: SlideInput): Reading {
  if (fill >= 0.75) return ["plin de amidon", "Bobul e plin de amidon, ca sămânța din care a pornit totul. Poate face o plantă nouă."];
  if (fill >= 0.25) return ["se umple", "Planta trimite în bob zahărul făcut de frunze, iar bobul îl păstrează ca amidon."];
  if (fill >= 0.03) return ["primele granule de amidon", "Bobul e tânăr: în unele celule au apărut primele granule de amidon."];
  return ["încă fără amidon", "Bobul abia s-a format: are celule, dar încă nu are amidon."];
}

const READERS: Record<MicroZone, (input: SlideInput) => Reading> = {
  seed: readSeed,
  root: readRoot,
  nodule: readNodule,
  leaf: readLeaf,
  stomata: readStomata,
  flower: readFlower,
  pod: readPod,
};

export const slideLevel = (zone: MicroZone, input: SlideInput): string => READERS[zone](input)[0];
export const slideCaption = (zone: MicroZone, input: SlideInput): string => READERS[zone](input)[1];

/** Ce se vede cu ochiul în fiecare desen; primul e cel principal */
const VISIBLE: Record<MicroZone, (input: SlideInput) => number[]> = {
  seed: (input) => Object.values(seedState(input)),
  root: (input) => [input.rootVigor, input.soilMoisture],
  nodule: (input) => [input.nodulation],
  leaf: (input) => [input.chlorophyll, input.turgor],
  stomata: (input) => [input.stomataOpen, input.turgor],
  flower: (input) => [input.flower],
  // La început contează și puținul: niciun strop de amidon arată altfel decât câteva granule
  pod: (input) => [Math.sqrt(input.fill)],
};
/** Sub atât, diferența nu se vede în desen, deci nici textul nu are voie să o anunțe. */
const VISIBLE_DIFFERENCE = 0.12;

export function looksAlike(zone: MicroZone, a: SlideInput, b: SlideInput): boolean {
  const [va, vb] = [VISIBLE[zone](a), VISIBLE[zone](b)];
  return va.every((v, i) => Math.abs(v - vb[i]) < VISIBLE_DIFFERENCE);
}

const MORE: Record<MicroZone, string> = {
  seed: "mai mult amidon",
  root: "mai mulți perișori",
  nodule: "mai multe celule cu bacterii",
  leaf: "mai multe cloroplaste verzi",
  stomata: "stomatele mai deschise",
  flower: "mai mult polen încolțit",
  pod: "mai mult amidon",
};

/** Când amândouă au aceeași descriere, dar în desen se vede o diferență: 0 sau 1 = care are mai mult. */
export function whoHasMore(zone: MicroZone, a: SlideInput, b: SlideInput): { index: 0 | 1; what: string } | null {
  const difference = VISIBLE[zone](a)[0] - VISIBLE[zone](b)[0];
  if (slideLevel(zone, a) !== slideLevel(zone, b) || Math.abs(difference) < VISIBLE_DIFFERENCE) return null;
  return { index: difference > 0 ? 0 : 1, what: MORE[zone] };
}

const IODINE = "Colorat cu iod: amidonul apare albastru-închis.";
const NOTES: Record<MicroZone, string | Record<Magnification, string>> = {
  seed: `Secțiune prin cotiledon (jumătatea de sămânță). ${IODINE}`,
  root: {
    100: "Vârful rădăcinii, tăiat pe lung, printre fire de pământ: jos căpăcelul, deasupra lui celule mici, mai sus celule lungi. Cu albastru, apa.",
    400: "Celulele mici de deasupra căpăcelului, mărite. Cele cu bastonașe mov (cromozomi) tocmai se împart în două.",
  },
  nodule: "Secțiune prin nodozitate. Bastonașele sunt bacterii Rhizobium.",
  leaf: "Secțiune prin frunză. Ovalele verzi din celule sunt cloroplastele.",
  stomata: "Fața de dedesubt a frunzei. Fiecare stomată are două celule de pază, cu o deschidere între ele.",
  flower: {
    100: "Ovarul florii, viitoarea păstaie: ovulele vor deveni boabe. Cu galben, tuburile de polen.",
    400: "Stigmatul florii, cu grăunțe de polen.",
  },
  pod: `Secțiune prin bobul care crește. ${IODINE}`,
};

export function zoneNote(zone: MicroZone, mag: Magnification): string {
  const note = NOTES[zone];
  return typeof note === "string" ? note : note[mag];
}

/** De ce nu se poate privi încă (sau nu mai) zona aleasă. */
export const ZONE_MISSING: Record<MicroZone, string> = {
  seed: "Cotiledoanele au căzut",
  root: "Rădăcina n-a ieșit încă",
  nodule: "Nu sunt încă nodozități",
  leaf: "Nu sunt frunze acum",
  stomata: "Nu sunt frunze acum",
  flower: "Nu e nicio floare deschisă acum",
  pod: "Nu sunt încă păstăi",
};
