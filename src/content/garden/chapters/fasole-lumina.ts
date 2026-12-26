import type { GardenMiniLesson } from "./types";

/** Mini-lecția „Lumina” (a 3-a din capitolul de bază, prima implementată). */
export const LESSON_LUMINA: GardenMiniLesson = {
  id: "fasole-lumina",
  title: "Lumina",
  difficulty: 2,
  steps: [
    {
      kind: "concept",
      id: "hrana-din-lumina",
      lab: { pots: [{ id: "B", place: "pervaz" }], day: 20 },
      scene: {
        lead: "O plantă nu mănâncă: își face singură hrana, din lumină, apă și aer.",
        ask: "Atinge punctul de pe frunză, ca să vezi unde.",
        spot: {
          zone: "leaf",
          lens: true,
          label: "Vezi frunza la microscop",
          text: "Ovalele verzi din celule se numesc cloroplaste.",
          strong: "Ele prind lumina și fac hrana plantei: asta e fotosinteza.",
        },
      },
    },
    {
      kind: "predict",
      id: "dulap-sau-pervaz",
      lab: {
        pots: [
          { id: "A", place: "dulap" },
          { id: "B", place: "pervaz" },
        ],
        day: 0,
      },
      options: [
        { text: "Cea de pe pervaz", pot: "B" },
        { text: "Cea din dulap", correct: true, pot: "A" },
        { text: "Sunt la fel" },
      ],
      run_to_day: 14,
      truth: [
        { is: "taller", a: "A", b: "B" },
        { is: "max_chlorophyll", pot: "A", value: 0.2 },
        { is: "min_chlorophyll", pot: "B", value: 0.75 },
      ],
      scene: {
        lead: "Două semințe la fel. După două săptămâni,",
        ask: "care plantă e mai înaltă?",
        explain: "La întuneric, răsadul se lungește repede ca să caute lumina. De aceea cel din dulap e mai înalt, dar palid.",
      },
    },
    {
      kind: "measure",
      id: "luxmetrul",
      tool: "luxmeter",
      lab: {
        pots: [
          { id: "A", place: "dulap" },
          { id: "B", place: "pervaz" },
        ],
        day: 14,
      },
      scene: {
        lead: "Ai primit un luxmetru: arată câtă lumină primește un loc.",
        ask: "Atinge fiecare ghiveci ca să măsori.",
        explain: "Fără lumină, planta din dulap nu își poate face hrana. Trăiește doar din rezerva din sămânță.",
      },
    },
    {
      kind: "microscope",
      id: "cloroplaste",
      lab: {
        pots: [
          { id: "A", place: "dulap" },
          { id: "B", place: "pervaz" },
        ],
        day: 14,
      },
      zone: "leaf",
      look_at: ["A", "B"],
      options: [
        { text: "Are puține cloroplaste verzi", correct: true },
        { text: "Are mai puține celule" },
        { text: "Are celule mai mici" },
      ],
      truth: [
        { is: "max_chlorophyll", pot: "A", value: 0.2 },
        { is: "min_chlorophyll", pot: "B", value: 0.75 },
      ],
      scene: {
        look: "Una e palidă, alta e verde. Atinge punctul de pe o frunză, ca să vezi celulele la microscop.",
        lead: "Caută cloroplastele, ovalele verzi din celule.",
        ask: "De ce e palidă planta din dulap?",
        explain: "La întuneric, cloroplastele nu se înverzesc. Frunza rămâne palidă și planta nu-și poate face hrana.",
      },
    },
    {
      kind: "experiment",
      id: "salveaza-planta",
      lab: {
        pots: [
          { id: "A", place: "dulap" },
          { id: "B", place: "pervaz" },
        ],
        day: 14,
      },
      control: { kind: "place", pot: "A", options: ["dulap", "camera", "pervaz"] },
      tools: ["luxmeter", "microscope"],
      run_to_day: 28,
      win: [
        { is: "alive", pot: "A" },
        { is: "min_chlorophyll", pot: "A", value: 0.75 },
      ],
      fail_feedback: [
        {
          when: [{ is: "dead", pot: "A" }],
          text:
            "Planta a murit pe la ziua 26: rezerva din sămânță s-a terminat, iar fără lumină nu și-a putut face hrană.",
        },
        {
          when: [{ is: "max_chlorophyll", pot: "A", value: 0.75 }],
          text: "Trăiește, dar e tot gălbuie și mică: lumina de acolo e prea puțină.",
        },
      ],
      explain_fail: "Planta nu și-a revenit. Încearcă alt loc sau mut-o mai devreme.",
      solution: { day: 14, option: "pervaz" },
      scene: {
        lead: "Planta din dulap e slăbită.",
        ask: "Mut-o unde crezi că îi e mai bine, apoi pornește timpul.",
        explain: "La lumină, frunzele s-au înverzit și planta crește din nou. Acum își face singură hrana.",
        hints: [
          "Pornește luxmetrul din dreapta, mută planta și vezi câtă lumină primește în fiecare loc.",
          "Cealaltă plantă stă pe pervaz și e verde. Acolo primește 12 ore de lumină pe zi.",
        ],
      },
    },
  ],
  unlocksTools: ["luxmeter"],
  scene_end: {
    lab: {
      pots: [
        { id: "A", place: "dulap", later: [{ day: 14, place: "pervaz" }] },
        { id: "B", place: "pervaz" },
      ],
      day: 28,
    },
    text: "Frunzele verzi fac hrana plantei din lumină. Fără lumină, planta se lungește, pălește și, până la urmă, moare.",
  },
};
