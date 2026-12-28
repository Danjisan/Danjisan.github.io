/**
 * Cât de fin se desenează o scenă 3D. Pornește de la calitatea cea mai bună și coboară doar când cadrele
 * chiar întârzie. Dacă rezoluția mică nu ajută (ecran ținut la 30 de cadre, procesor ocupat), revine și rămâne așa.
 */

const LEVELS = [2, 1.5, 1];
/** Peste atât (ms pe cadru) mișcarea se simte sacadată: sub ~42 de cadre pe secundă */
const SLOW_MS = 24;
/** La început se pregătesc materialele, iar după o schimbare placa grafică are nevoie de câteva cadre */
const SETTLE_FRAMES = 20;
const WINDOW_FRAMES = 40;
/** Câte dintre cele mai lente cadre nu se pun: sunt sughițuri, nu viteza scenei */
const IGNORED_FRAMES = 4;
/** Cel puțin atât trebuie să scadă timpul unui cadru ca rezoluția mică să merite */
const WORTH_IT = 0.9;
/** O pauză (altă filă, ecran stins), nu un cadru lent */
const PAUSE_MS = 500;

/** Densitățile maxime de încercat pe un ecran; cele care n-ar schimba nimic lipsesc. */
export const levelsFor = (screenDensity: number): number[] => LEVELS.filter((level, i) => i === 0 || level < screenDensity);

/** Primește durata fiecărui cadru; întoarce noua densitate maximă când trebuie schimbată, altfel `null`. */
export function createResolutionGovernor(levels: number[]): (frameMs: number) => number | null {
  let level = 0;
  let settle = SETTLE_FRAMES;
  let atBest: number | null = null;
  let done = levels.length < 2;
  let frames: number[] = [];

  return (frameMs) => {
    if (done || frameMs > PAUSE_MS) return null;
    if (settle > 0) {
      settle--;
      return null;
    }
    frames.push(frameMs);
    if (frames.length < WINDOW_FRAMES) return null;
    const kept = frames.sort((a, b) => a - b).slice(0, -IGNORED_FRAMES);
    const mean = kept.reduce((sum, ms) => sum + ms, 0) / kept.length;
    frames = [];
    if (mean <= SLOW_MS) return null;

    atBest ??= mean;
    if (level < levels.length - 1) {
      level++;
      settle = SETTLE_FRAMES;
      return levels[level];
    }
    done = true;
    return mean > atBest * WORTH_IT ? levels[0] : null;
  };
}
