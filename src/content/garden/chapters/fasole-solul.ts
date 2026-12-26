import type { GardenMiniLesson } from "./types";

/** Mini-lecția „Solul” (a 5-a din capitolul de bază). Ambele ghivece stau pe pervaz; se schimbă doar aciditatea solului. */
export const LESSON_SOLUL: GardenMiniLesson = {
  id: "fasole-solul",
  title: "Solul",
  difficulty: 2,
  steps: [
    {
      kind: "concept",
      id: "azotul",
      lab: { pots: [{ id: "B", place: "pervaz" }], day: 30 },
      scene: {
        lead: "Ca să fie verde, planta are nevoie de azot. Îl primește prin nodozități, umflăturile mici de pe rădăcină.",
        ask: "Atinge una, ca să vezi ce e în ea.",
        spot: {
          zone: "nodule",
          lens: true,
          label: "Vezi nodozitatea la microscop",
          text: "Bastonașele din celulele roz sunt bacterii bune.",
          strong: "Ele iau azotul din aer și îl dau plantei, iar planta le dă zahăr.",
        },
      },
    },
    {
      kind: "measure",
      id: "ph-metrul",
      tool: "ph",
      lab: {
        pots: [
          { id: "A", name: "Solul 1", place: "pervaz", soil: "acid" },
          { id: "B", name: "Solul 2", place: "pervaz", soil: "neutru" },
        ],
        day: 0,
      },
      scene: {
        lead: "Ai primit un pH-metru: arată cât de acid e solul, adică pământul.",
        ask: "Atinge fiecare ghiveci ca să măsori.",
        explain: "Solul acid e acru, ca zeama de lămâie. Bacteriile bune trăiesc greu în el; le place cel neutru.",
      },
    },
    {
      kind: "predict",
      id: "acid-sau-neutru",
      lab: {
        pots: [
          { id: "A", name: "Sol acid", place: "pervaz", soil: "acid" },
          { id: "B", name: "Sol neutru", place: "pervaz", soil: "neutru" },
        ],
        day: 0,
      },
      options: [
        { text: "La fel ca cealaltă" },
        { text: "Mai mică și mai galbenă", correct: true },
        { text: "Va muri" },
      ],
      run_to_day: 30,
      truth: [
        { is: "alive", pot: "A" },
        { is: "alive", pot: "B" },
        { is: "taller", a: "B", b: "A" },
        { is: "max_chlorophyll", pot: "A", value: 0.65 },
        { is: "min_chlorophyll", pot: "B", value: 0.8 },
      ],
      scene: {
        lead: "Două semințe la fel, cu aceeași lumină și apă, dar în soluri diferite.",
        ask: "Cum va fi planta din solul acid?",
        explain: "A crescut mai puțin și e gălbuie, deși are lumină și apă. Hai să vedem ce s-a întâmplat la rădăcină.",
      },
    },
    {
      kind: "microscope",
      id: "nodozitati",
      lab: {
        pots: [
          { id: "A", name: "Sol acid", place: "pervaz", soil: "acid" },
          { id: "B", name: "Sol neutru", place: "pervaz", soil: "neutru" },
        ],
        day: 30,
      },
      zone: "nodule",
      look_at: ["A", "B"],
      options: [
        { text: "Prea multe bacterii îi iau hrana" },
        { text: "Solul acid i-a ars frunzele" },
        { text: "Puține bacterii, deci puțin azot", correct: true },
      ],
      truth: [
        { is: "max_nodulation", pot: "A", value: 0.35 },
        { is: "min_nodulation", pot: "B", value: 0.7 },
      ],
      scene: {
        look: "Planta din solul acid e mică și gălbuie. Atinge o nodozitate, ca să vezi bacteriile din ea.",
        lead: "Celulele roz sunt pline cu bacterii bune.",
        ask: "De ce s-a îngălbenit planta din solul acid?",
        explain: "În solul acid bacteriile trăiesc greu, deci planta primește puțin azot. Fără azot, frunzele nu rămân verzi.",
      },
    },
    {
      kind: "experiment",
      id: "salveaza-planta-galbena",
      lab: {
        pots: [
          { id: "A", place: "pervaz", soil: "acid" },
          { id: "B", name: "Sol neutru", place: "pervaz", soil: "neutru" },
        ],
        day: 30,
      },
      control: { kind: "soil", pot: "A", options: ["acid", "neutru", "bazic"] },
      tools: ["ph", "microscope"],
      micro_zones: ["nodule", "leaf"],
      run_to_day: 50,
      win: [
        { is: "alive", pot: "A" },
        { is: "min_chlorophyll", pot: "A", value: 0.8 },
      ],
      fail_feedback: [
        {
          when: [{ is: "alive", pot: "A" }],
          text: "Trăiește, dar a rămas gălbuie: în pământul acesta bacteriile tot nu se simt bine, deci îi dau puțin azot.",
        },
      ],
      explain_fail: "Planta nu și-a revenit. Încearcă alt pământ.",
      solution: { day: 30, option: "neutru" },
      scene: {
        lead: "Solul poate fi acid, neutru sau bazic. Bazic e opusul lui acid.",
        ask: "Alege unul mai bun pentru planta ta, apoi pornește timpul.",
        explain: "În solul neutru bacteriile s-au înmulțit și i-au dat azot. Grădinarii presară var peste solul prea acid.",
        hints: [
          "Pornește pH-metrul din dreapta și încearcă fiecare sol. Apa cu săpun, de exemplu, e bazică.",
          "Bacteriilor le place solul nici prea acid, nici prea bazic. Cealaltă plantă stă în sol neutru.",
        ],
      },
    },
  ],
  unlocksTools: ["ph"],
  scene_end: {
    lab: {
      pots: [
        { id: "A", place: "pervaz", soil: "acid", later: [{ day: 30, soil: "neutru" }] },
        { id: "B", name: "Sol neutru", place: "pervaz", soil: "neutru" },
      ],
      day: 50,
    },
    text: "Bacteriile din rădăcini îi dau fasolei azot, ca să fie verde. În solul prea acid sau prea bazic ele trăiesc greu.",
  },
};
