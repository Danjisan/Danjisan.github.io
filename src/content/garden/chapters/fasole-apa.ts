import type { GardenMiniLesson } from "./types";

/** Mini-lecția „Apa” (a 4-a din capitolul de bază). Ambele ghivece stau pe pervaz; se schimbă doar udarea. */
export const LESSON_APA: GardenMiniLesson = {
  id: "fasole-apa",
  title: "Apa",
  difficulty: 2,
  steps: [
    {
      kind: "concept",
      id: "drumul-apei",
      lab: { pots: [{ id: "B", place: "pervaz", watering: "normal" }], day: 20 },
      scene: {
        lead: "Sub pământ, rădăcina lucrează tot timpul pentru plantă.",
        ask: "Atinge punctul de pe ea, ca s-o vezi la microscop.",
        spot: {
          zone: "root",
          lens: true,
          label: "Vezi rădăcina la microscop",
          text: "Rădăcina bea apa albastră din jurul firelor de pământ",
          strong: "și respiră aerul din golurile dintre ele.",
        },
      },
    },
    {
      kind: "predict",
      id: "mai-multa-apa",
      lab: {
        pots: [
          { id: "A", name: "Multă apă", place: "pervaz", watering: "high" },
          { id: "B", name: "Udată normal", place: "pervaz", watering: "normal" },
        ],
        day: 0,
      },
      options: [
        { text: "Cea cu multă apă", pot: "A" },
        { text: "Cea udată normal", correct: true, pot: "B" },
        { text: "Vor crește la fel" },
      ],
      run_to_day: 28,
      truth: [
        { is: "taller", a: "B", b: "A" },
        { is: "dead", pot: "A" },
      ],
      scene: {
        lead: "Două semințe la fel, dar una primește atâta apă, încât umple golurile din pământ.",
        ask: "Care crește mai mare?",
        explain: "Planta cu multă apă a murit.",
        why: {
          zone: "root",
          label: "Vezi rădăcinile la microscop",
          invite: "Atinge o rădăcină, ca să vezi de ce.",
          text: "Apa a umplut golurile dintre firele de pământ.",
          strong: "Fără aer, rădăcina n-a mai putut respira și a putrezit.",
        },
      },
    },
    {
      kind: "measure",
      id: "umidometrul",
      tool: "moisture",
      lab: {
        pots: [
          { id: "A", name: "Multă apă", place: "pervaz", watering: "high" },
          { id: "B", name: "Udată normal", place: "pervaz", watering: "normal" },
        ],
        day: 12,
      },
      scene: {
        lead: "Ai primit un umidometru: arată cât de ud e pământul.",
        ask: "Atinge fiecare ghiveci ca să măsori.",
        explain: "În pământul prea ud, sămânța nu are aer și încă n-a răsărit. În cel umed, planta a ieșit deja.",
      },
    },
    {
      kind: "microscope",
      id: "stomate",
      lab: {
        pots: [
          { id: "A", name: "Neudată", place: "pervaz", dry_from_day: 14 },
          { id: "B", name: "Udată", place: "pervaz" },
        ],
        day: 18,
      },
      zone: "stomata",
      look_at: ["A", "B"],
      options: [
        { text: "Deschise, trag apă din aer" },
        { text: "Închise, țin apa în frunză", correct: true },
        { text: "Închise, opresc lumina" },
      ],
      truth: [
        { is: "alive", pot: "A" },
        { is: "max_stomata", pot: "A", value: 0.2 },
        { is: "min_stomata", pot: "B", value: 0.9 },
      ],
      scene: {
        look: "Apa ține planta dreaptă: cea neudată de 4 zile s-a ofilit. Atinge punctul de pe o frunză, ca s-o vezi la microscop.",
        lead: "Prin găurelele numite stomate intră aerul din care planta își face hrana, dar iese și apă.",
        ask: "Cum o ajută stomatele pe planta neudată?",
        explain: "Stomatele închise păstrează apa din frunză. Dar nu mai intră nici aer, așa că planta nu-și mai poate face hrana.",
      },
    },
    {
      kind: "experiment",
      id: "salveaza-planta-uda",
      lab: {
        pots: [
          { id: "A", name: "Multă apă", place: "pervaz", watering: "high" },
          { id: "B", name: "Udată normal", place: "pervaz", watering: "normal" },
        ],
        day: 12,
      },
      control: { kind: "watering", pot: "A", options: ["low", "normal", "high"] },
      tools: ["moisture"],
      run_to_day: 30,
      win: [
        { is: "alive", pot: "A" },
        { is: "min_height", pot: "A", value: 12 },
      ],
      fail_feedback: [
        {
          when: [{ is: "dead", pot: "A" }],
          text: "Planta a murit: în pământul îmbibat cu apă rădăcinile n-au avut aer și au putrezit.",
        },
        {
          when: [{ is: "alive", pot: "A" }],
          text:
            "Trăiește, dar a crescut puțin. Fie acum are prea puțină apă, fie ai schimbat udarea prea târziu.",
        },
      ],
      explain_fail: "Planta nu și-a revenit. Încearcă altă udare.",
      solution: { day: 12, option: "normal" },
      scene: {
        lead: "Sămânța ta stă în apă de 12 zile.",
        ask: "Alege cum o uzi de acum, apoi pornește timpul.",
        explain: "Pământul s-a mai uscat, iar golurile s-au umplut din nou cu aer. Rădăcina a putut să respire și planta a crescut.",
        hints: [
          "Pornește umidometrul din dreapta și compară pământul din cele două ghivece.",
          "Cealaltă plantă a crescut frumos cu udare normală.",
        ],
      },
    },
  ],
  unlocksTools: ["moisture"],
  scene_end: {
    lab: {
      pots: [
        { id: "A", place: "pervaz", watering: "high", later: [{ day: 12, watering: "normal" }] },
        { id: "B", name: "Udată normal", place: "pervaz", watering: "normal" },
      ],
      day: 30,
    },
    text: "Planta are nevoie de apă cât trebuie. Prea puțină o ofilește, iar prea multă îi lasă rădăcinile fără aer.",
  },
};
