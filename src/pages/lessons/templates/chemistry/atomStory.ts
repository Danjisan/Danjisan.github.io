import { CONTACT, smooth, timelineOf, type Setup } from "./sodiumModel";

/**
 * Povestea la nivel de atomi, legată de timpul din pahar. Prima pereche de atomi e arătată foarte încet
 * (paharul aproape stă pe loc), apoi restul merge odată cu reacția. Totul e funcție de `s`, deci se derulează și înapoi.
 * E un model: 8 atomi țin locul unei bucăți întregi, iar durata fiecărui pas e aleasă ca să se poată urmări.
 */

export type Beat = "metal" | "meet" | "leave" | "split" | "bond" | "rest" | "done";

/** Doi atomi de sodiu și două molecule de apă dau o moleculă de hidrogen */
export const PAIRS = 4;
export const SODIUM = PAIRS * 2;
export const WATERS = 12;

const LASTS: Record<Exclude<Beat, "rest">, number> = { metal: 6, meet: 7, leave: 7, split: 8, bond: 7, done: 5 };
/** Cât ține o pereche după prima; vin una după alta, ca să se vadă fiecare */
const TURN = 3.9;

type Span = readonly [from: number, to: number];

/** Când i se întâmplă fiecare lucru unei perechi */
export interface PairEvent {
  approach: Span;
  leave: Span;
  /** Pleacă un hidrogen, cu electronul lui, apoi electronul sodiului îi ia locul */
  split: Span;
  join: Span;
  depart: Span;
}

export interface Story {
  beats: { beat: Beat; from: number; to: number }[];
  pairs: PairEvent[];
  end: number;
  /** [timpul poveștii, timpul din pahar] */
  clock: Span[];
}

/** Ordinea din `split`: întâi pleacă hidrogenul, apoi electronul sodiului intră în locul rămas gol */
export function partsOf({ split: [from, to] }: PairEvent, s: number) {
  const at = (k: number) => from + (to - from) * k;
  return { parted: smooth(from, at(0.6), s), taken: smooth(at(0.4), to, s) };
}

function makeStory(setup: Setup): Story {
  const { burst, gone, end: labEnd } = timelineOf(setup);
  const names: Beat[] = ["metal", "meet", "leave", "split", "bond", "rest", "done"];
  const lasts = { ...LASTS, rest: 2.2 + TURN * (PAIRS - 1) };
  let end = 0;
  const beats = names.map((beat) => ({ beat, from: end, to: (end += lasts[beat]) }));
  const at = (beat: Beat) => beats.find((b) => b.beat === beat)!;
  const [meet, leave, split, bond, rest] = [at("meet"), at("leave"), at("split"), at("bond"), at("rest")];

  const pairs = Array.from({ length: PAIRS }, (_, k): PairEvent => {
    if (k === 0) {
      return {
        approach: [meet.from + 0.3, meet.to - 1.2],
        leave: [leave.from + 0.8, leave.from + 4],
        split: [split.from + 0.8, split.from + 5],
        join: [bond.from + 0.6, bond.from + 2.6],
        depart: [bond.to - 1.4, rest.from + 2],
      };
    }
    const from = rest.from + 1.6 + TURN * (k - 1);
    return { approach: [from, from + 1], leave: [from + 0.8, from + 1.4], split: [from + 1.3, from + 1.9], join: [from + 1.8, from + 2.2], depart: [from + 2.6, from + TURN + 0.4] };
  });

  const clock: Span[] = [[0, 0], [meet.from, CONTACT], [rest.from, CONTACT + 0.3]];
  // Explozia are povestea ei; aici paharul se oprește chiar înainte
  if (burst !== null) clock.push([rest.to, burst - 0.05], [end, burst - 0.05]);
  else clock.push([rest.to, gone], [end, labEnd]);
  return { beats, pairs, end, clock };
}

const known = new WeakMap<Setup, Story>();
export function storyOf(setup: Setup): Story {
  let story = known.get(setup);
  if (!story) known.set(setup, (story = makeStory(setup)));
  return story;
}

/* ── Schema 2D: doar prima pereche, apoi rezultatul ── */
export const RESULT_S = 16;
/** Din rezultat: cât se vorbește doar despre ioni, înainte de ecuație */
const IONS_S = 9;
const pairEnd = ({ beats }: Story) => beats.find((b) => b.beat === "rest")!.from;
export const schemeEnd = (story: Story) => pairEnd(story) + RESULT_S;
/** Când se vede atracția dintre ioni și când apare ecuația, în timpul schemei */
export const ionsAt = pairEnd;
export const equationAt = (story: Story) => pairEnd(story) + IONS_S;
/** Clipa din schemă pentru o clipă din povestea întreagă și invers: la fel până pleacă H₂, apoi restul se strânge în rezultat */
export function toScheme(story: Story, s: number): number {
  const from = pairEnd(story);
  return s <= from ? s : from + ((s - from) * RESULT_S) / (story.end - from);
}
export function fromScheme(story: Story, s: number): number {
  const from = pairEnd(story);
  return s <= from ? s : from + ((s - from) * (story.end - from)) / RESULT_S;
}

export const beatAt = ({ beats }: Story, s: number): Beat => (beats.find((b) => s < b.to) ?? beats[beats.length - 1]).beat;

/** Ce oră e în pahar când povestea a ajuns la `s` */
export function labTimeAt({ clock }: Story, s: number): number {
  const next = Math.max(1, clock.findIndex(([at]) => at >= s));
  const [[s0, t0], [s1, t1]] = s >= clock[clock.length - 1][0] ? clock.slice(-2) : [clock[next - 1], clock[next]];
  return t0 + (t1 - t0) * Math.min(1, Math.max(0, (s - s0) / (s1 - s0)));
}

/** Cât de aproape e camera: 0 = toată bucata, 1 = prima pereche */
export function closeAt({ beats, pairs }: Story, s: number): number {
  return smooth(beats[0].to - 2.2, beats[0].to, s) * (1 - smooth(...pairs[0].depart, s));
}

/** Cât de luminată e o pereche: când îi vine rândul, restul se estompează. `k` = −1 pentru apa care doar privește */
export function lightAt({ beats, pairs }: Story, k: number, s: number): number {
  const at = (beat: Beat) => beats.find((b) => b.beat === beat);
  const last = at("done")!;
  const dim = smooth(at("meet")!.from - 0.8, at("meet")!.from + 0.2, s) * (1 - smooth(last.from - 0.3, last.from + 0.3, s));
  const pair = pairs[k];
  const on = pair ? smooth(pair.approach[0] - 0.5, pair.approach[0] + 0.1, s) * (1 - smooth(pair.depart[1] - 0.6, pair.depart[1], s)) : 0;
  return 1 - dim * (1 - on);
}

export interface Counts {
  sodium: number;
  water: number;
  ions: number;
  hydroxide: number;
  hydrogen: number;
}

/** Numărate după ce s-a văzut pe ecran: ion după ce a plecat electronul, H₂ după ce s-au legat hidrogenii */
export function countsAt({ pairs }: Story, s: number): Counts {
  const past = (key: "leave" | "split" | "join") => pairs.filter((pair) => s >= pair[key][1]).length;
  const [ions, hydroxide] = [past("leave") * 2, past("split") * 2];
  return { sodium: SODIUM - ions, water: WATERS - hydroxide, ions, hydroxide, hydrogen: past("join") };
}
