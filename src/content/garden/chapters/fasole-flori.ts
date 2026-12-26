import type { GardenMiniLesson, PotSetup } from "./types";

/** Cresc la fel până apar mugurii; din ziua 36 planta A primește puțină apă. */
const POTS: PotSetup[] = [
  { id: "A", name: "Puțină apă", place: "pervaz", low_from_day: 36 },
  { id: "B", name: "Udată normal", place: "pervaz" },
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
      lab: { pots: [{ id: "B", place: "pervaz" }], day: 46, count_blooms: true },
      scene: {
        lead: "După vreo 40 de zile, fasolea înflorește, iar din flori cresc păstăi cu boabe.",
        ask: "Atinge o floare, ca să vezi cum.",
        spot: {
          zone: "flower",
          lens: true,
          label: "Vezi floarea la microscop",
          text: "Cu galben sunt tuburile de polen. Ele coboară până la ovule,",
          strong: "iar ovulele la care ajung devin boabe.",
        },
      },
    },
    {
      kind: "predict",
      id: "sete-la-inflorire",
      lab: { pots: POTS, day: 36, count_blooms: true },
      options: [
        { text: "Moare" },
        { text: "Trăiește, dar face puține păstăi", correct: true },
        { text: "Face la fel de multe păstăi" },
      ],
      run_to_day: 60,
      truth: [
        { is: "alive", pot: "A" },
        { is: "min_chlorophyll", pot: "A", value: 0.75 },
        { is: "max_pods", pot: "A", value: 5 },
        { is: "min_pods", pot: "B", value: 12 },
      ],
      scene: {
        lead: "Două plante la fel, chiar înainte să înflorească. De acum, una primește mai puțină apă.",
        ask: "Ce se întâmplă cu ea?",
        explain: "E vie și verde, dar cele mai multe flori i-au căzut. Florile simt setea mai repede decât frunzele.",
      },
    },
    {
      kind: "microscope",
      id: "polenul",
      lab: { pots: POTS, day: 44, count_blooms: true },
      zone: "flower",
      look_at: ["A", "B"],
      options: [
        { text: "Florile ei nu au deloc polen" },
        { text: "Polenul nu ajunge la toate ovulele", correct: true },
        { text: "Are prea mult polen" },
      ],
      truth: [
        { is: "min_flower", pot: "A", value: 0.45 },
        { is: "max_flower", pot: "A", value: 0.65 },
        { is: "min_flower", pot: "B", value: 0.9 },
      ],
      scene: {
        look: "Ne întoarcem în ziua 44, când erau înflorite. Atinge o floare, ca să vezi ce a pățit.",
        lead: "Caută ovulele la care n-a ajuns niciun tub galben.",
        ask: "De ce face planta însetată mai puține păstăi?",
        explain: "Fără destulă apă, o parte din polen s-a uscat. Floarea la care ajunge puțin polen cade sau face puține boabe.",
      },
    },
    {
      kind: "microscope",
      id: "bobul",
      lab: { pots: [{ id: "B", name: "Udată normal", place: "pervaz" }], day: 60, count_blooms: true },
      zone: "pod",
      look_at: ["B"],
      options: [
        { text: "Pentru culoarea păstăii" },
        { text: "Pentru frunzele ei, la iarnă" },
        { text: "Pentru planta care iese din bob", correct: true },
      ],
      truth: [
        { is: "alive", pot: "B" },
        { is: "min_pods", pot: "B", value: 12 },
        { is: "min_seeds", pot: "B", value: 50 },
      ],
      scene: {
        look: "Ziua 60: planta are păstăi. Atinge una, ca să vezi un bob la microscop.",
        lead: "Bobul e plin de amidon, ca sămânța din care a pornit planta.",
        ask: "Pentru cine strânge atâta hrană?",
        explain: "Bobul e o sămânță. Cât stă sub pământ, planta cea nouă trăiește din amidonul lui. Așa se închide cercul.",
      },
    },
    {
      kind: "experiment",
      id: "salveaza-recolta",
      lab: { pots: POTS, day: 42, count_blooms: true },
      control: { kind: "watering", pot: "A", options: [60, 160, 300] },
      tools: ["moisture", "microscope"],
      micro_zones: ["flower", "pod"],
      run_to_day: 68,
      win: [
        { is: "alive", pot: "A" },
        { is: "min_seeds", pot: "A", value: 40 },
      ],
      fail_feedback: [
        {
          when: [{ is: "dead", pot: "A" }, { is: "max_moisture", pot: "A", value: 0.25 }],
          text: "Planta a murit de sete: a primit mai puțină apă decât pierde pământul, așa că s-a uscat tot mai tare.",
        },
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
      solution: { day: 42, option: 160 },
      scene: {
        lead: "Planta ta a înflorit, dar îi e sete. Pământul pierde cam 150 ml de apă pe zi.",
        ask: "Câtă apă îi dai, ca până în ziua 68 să strângi 40 de boabe?",
        won: "Ai salvat recolta!",
        explain: "Florile căzute nu s-au mai întors, dar cele noi au avut destulă apă și au făcut păstăi.",
        hints: [
          "Pornește umidometrul din dreapta și compară cele două ghivece.",
          "Dacă îi dai mai puțin decât pierde, pământul se usucă tot mai tare. Dacă îi dai mult mai mult, se umple de apă.",
        ],
      },
    },
  ],
  scene_end: {
    lab: {
      pots: [
        { id: "A", place: "pervaz", low_from_day: 36, later: [{ day: 42, watering: 160 }] },
        { id: "B", name: "Udată normal", place: "pervaz" },
      ],
      day: 68,
    },
    text: "Polenul ajunge la ovule, iar ele devin boabe, adică semințe noi. Fără apă la înflorire, florile cad.",
  },
};
