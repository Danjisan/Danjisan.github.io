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
      title: "Planta își face singură hrana",
      text:
        "O plantă nu mănâncă: își face singură hrana din lumină, apă și aer. Frunzele verzi sunt „bucătăria” ei.\n\n" +
        "Până îi cresc frunzele, răsadul trăiește din rezerva din sămânță.",
      aside:
        "Substanța verde din frunze se numește clorofilă: ea prinde lumina. " +
        "Felul în care planta își face hrana cu ajutorul luminii se numește fotosinteză.",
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
      question: "Două semințe de fasole la fel: una în dulap, una pe pervaz. După două săptămâni, care plantă e mai înaltă?",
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
      explain_after:
        "Cea din dulap e mai înaltă, dar palidă și subțire. În întuneric, răsadul își folosește rezerva " +
        "ca să se lungească repede, căutând lumina. Pe pervaz crește mai încet, dar e verde și puternic.",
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
      goal: "Ai primit un luxmetru: el arată câtă lumină primește un loc. Măsoară lumina la ambele ghivece.",
      lab: {
        pots: [
          { id: "A", place: "dulap" },
          { id: "B", place: "pervaz" },
        ],
        day: 14,
      },
      explain_after:
        "În dulap e întuneric: planta nu își poate face hrana și trăiește doar din rezervă. " +
        "Pe pervaz primește 12 ore de lumină pe zi.",
      scene: {
        lead: "Ai primit un luxmetru: arată câtă lumină primește un loc.",
        ask: "Atinge fiecare ghiveci ca să măsori.",
        explain: "Fără lumină, planta din dulap nu își poate face hrana. Trăiește doar din rezerva din sămânță.",
      },
    },
    {
      kind: "microscope",
      id: "cloroplaste",
      goal: "Atinge frunza fiecărei plante și uită-te la celulele ei la microscop.",
      lab: {
        pots: [
          { id: "A", place: "dulap" },
          { id: "B", place: "pervaz" },
        ],
        day: 14,
      },
      zone: "leaf",
      look_at: ["A", "B"],
      question: "De ce e palidă planta din dulap?",
      options: [
        { text: "Celulele ei au foarte puține cloroplaste verzi", short: "Are puține cloroplaste verzi", correct: true },
        { text: "Frunza ei are mai puține celule", short: "Are mai puține celule" },
        { text: "Celulele ei sunt mai mici", short: "Are celule mai mici" },
      ],
      truth: [
        { is: "max_chlorophyll", pot: "A", value: 0.2 },
        { is: "min_chlorophyll", pot: "B", value: 0.75 },
      ],
      explain_after:
        "Cloroplastele sunt ovalele verzi din celule: în ele se face fotosinteza. La întuneric planta nu le " +
        "înverzește, așa că frunza rămâne gălbuie și nu își poate face hrana.",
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
      goal: "Planta din dulap e palidă și slăbită. Salveaz-o: mut-o unde crezi că e mai bine și pornește timpul până în ziua 28.",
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
      hints: [
        "Mută ghiveciul A și măsoară lumina în fiecare loc înainte să pornești timpul.",
        "Pe pervaz, planta B a primit lumină potrivită 12 ore pe zi.",
      ],
      explain_after:
        "Ai salvat-o! La lumină, frunzele s-au înverzit în câteva zile și planta a pornit din nou să crească. " +
        "Tulpina lungă rămâne, dar acum își face singură hrana.",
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
  summary:
    "Plantele au nevoie de lumină ca să își facă hrana (fotosinteză), în cloroplastele din frunze. " +
    "Fără lumină, răsadul se lungește, rămâne palid și moare când i se termină rezerva din sămânță.",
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
