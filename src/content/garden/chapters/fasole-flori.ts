import type { GardenMiniLesson, PotSetup } from "./types";

/** Cresc la fel până apar mugurii; din ziua 36 planta A primește puțină apă. */
const POTS: PotSetup[] = [
  { id: "A", place: "pervaz", low_from_day: 36 },
  { id: "B", place: "pervaz" },
];

/** Mini-lecția „Flori și păstăi” (a 6-a din capitolul de bază): de la floare la boabe, și ce o strică. */
export const LESSON_FLORI: GardenMiniLesson = {
  id: "fasole-flori",
  title: "Flori și păstăi",
  difficulty: 2,
  steps: [
    {
      kind: "concept",
      id: "din-floare-pastaie",
      title: "Din floare, păstaie",
      text: "După vreo 40 de zile, fasolea înflorește. Dacă totul merge bine, din floare crește o păstaie cu boabe.",
      aside:
        "Multe plante au nevoie de albine ca să ducă polenul de la o floare la alta. Floarea de fasole se descurcă de " +
        "obicei singură: polenul ei ajunge chiar pe ea.",
      lab: { pots: [{ id: "B", place: "pervaz" }], day: 46, count_blooms: true },
    },
    {
      kind: "predict",
      id: "sete-la-inflorire",
      question: "Două plante la fel, chiar înainte să înflorească. De acum, A primește mai puțină apă. Ce se va întâmpla cu ea?",
      lab: { pots: POTS, day: 36, count_blooms: true },
      options: [
        { text: "Va muri" },
        { text: "Va trăi, dar va face puține păstăi", correct: true },
        { text: "Va face la fel de multe păstăi ca B" },
      ],
      run_to_day: 60,
      truth: [
        { is: "alive", pot: "A" },
        { is: "min_chlorophyll", pot: "A", value: 0.75 },
        { is: "max_pods", pot: "A", value: 5 },
        { is: "min_pods", pot: "B", value: 12 },
      ],
      explain_after:
        "Planta A trăiește și are frunzele verzi, dar cele mai multe flori i-au căzut. Florile simt setea mai repede " +
        "decât frunzele. Hai să vedem ce s-a întâmplat în ele.",
    },
    {
      kind: "microscope",
      id: "polenul",
      goal: "Ne întoarcem în ziua 44, când plantele erau înflorite. Uită-te la câte o floare de la fiecare. Încearcă și ×400.",
      lab: { pots: POTS, day: 44, count_blooms: true },
      zone: "flower",
      look_at: ["A", "B"],
      look_for:
        "Tuburile de polen ajung la toate ovulele? La ×400, caută grăunțe uscate, fără tub. Uită-te și la cealaltă plantă.",
      question: "De ce face planta A mai puține păstăi?",
      options: [
        { text: "Florile ei nu au polen deloc" },
        { text: "La unele ovule nu ajunge niciun tub de polen", correct: true },
        { text: "Are prea mult polen, iar ovulele se sufocă" },
      ],
      truth: [
        { is: "min_flower", pot: "A", value: 0.45 },
        { is: "max_flower", pot: "A", value: 0.65 },
        { is: "min_flower", pot: "B", value: 0.9 },
      ],
      explain_after:
        "Fiecare grăunte bun de polen scoate un tub care coboară până la un ovul, iar ovulul devine bob. Plantei A " +
        "i-a lipsit apa, așa că o parte din polen s-a uscat. Floarea fără destule ovule fecundate cade sau face puține boabe.",
    },
    {
      kind: "microscope",
      id: "bobul",
      goal: "A trecut timpul, iar planta B are păstăi. Uită-te într-un bob: amidonul se vede albastru-închis.",
      lab: { pots: [{ id: "B", place: "pervaz" }], day: 60, count_blooms: true },
      zone: "pod",
      look_at: ["B"],
      look_for: "Cât amidon e în bob? Gândește-te cine va avea nevoie de el.",
      question: "De ce strânge planta atâta amidon în boabe?",
      options: [
        { text: "Ca să aibă păstaia culoare" },
        { text: "Ca să-l folosească iarna frunzele ei" },
        { text: "Ca să aibă hrană planta care va ieși din bob", correct: true },
      ],
      truth: [
        { is: "alive", pot: "B" },
        { is: "min_pods", pot: "B", value: 12 },
        { is: "min_seeds", pot: "B", value: 50 },
      ],
      explain_after:
        "Bobul e o sămânță, ca aceea din care a pornit planta ta. Cât stă sub pământ, fără lumină, planta cea nouă " +
        "trăiește din amidonul acesta. Așa se închide cercul: sămânță, plantă, floare, păstaie, sămânță.",
    },
    {
      kind: "experiment",
      id: "salveaza-recolta",
      goal: "Ziua 42: planta A a înflorit, dar îi e sete. Schimbă udarea ca să aduni cel puțin 40 de boabe de la ea până în ziua 68.",
      lab: { pots: POTS, day: 42, count_blooms: true },
      control: { kind: "watering", pot: "A", options: ["low", "normal", "high"] },
      tools: ["moisture", "microscope"],
      micro_zones: ["flower", "pod"],
      run_to_day: 68,
      win: [
        { is: "alive", pot: "A" },
        { is: "min_seeds", pot: "A", value: 40 },
      ],
      hints: ["Măsoară umiditatea la A și la B. Care plantă leagă mai multe păstăi?", "Și prea multă apă strică: rădăcinile au nevoie de aer."],
      explain_after:
        "Ai salvat recolta! Florile căzute nu s-au mai întors, dar cele noi au avut destulă apă și au făcut păstăi. " +
        "De aceea grădinarii au grijă să nu lipsească apa tocmai când înflorește fasolea.",
      fail_feedback: [
        {
          when: [{ is: "dead", pot: "A" }],
          text: "Planta a murit: pământul a rămas îmbibat, iar rădăcinile nu au mai avut aer.",
        },
        {
          when: [{ is: "alive", pot: "A" }],
          text: "Planta trăiește, dar a făcut puține boabe: florile au căzut, pentru că tot nu au avut destulă apă.",
        },
      ],
      explain_fail: "Nu s-au strâns destule boabe. Încearcă altă udare.",
      solution: { day: 42, option: "normal" },
    },
  ],
  summary:
    "Polenul trimite tuburi până la ovule, iar ovulele devin boabe pline de amidon, adică semințe noi. Dacă lipsește " +
    "apa la înflorire, florile cad și rămân puține păstăi, chiar dacă planta trăiește.",
};
