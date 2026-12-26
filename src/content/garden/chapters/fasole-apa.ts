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
      title: "Rădăcina bea și respiră",
      text:
        "Rădăcinile iau apa din pământ, iar ea urcă prin tulpină până în frunze. Dar au nevoie și de aer, ca să " +
        "respire: îl găsesc în golurile mici dintre firele de pământ.",
      aside:
        "Celulele pline cu apă țin planta dreaptă. Fără apă, ele se înmoaie și planta se ofilește.",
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
      question:
        "Două ghivece pe pervaz: A primește multă apă, B o udare normală. Mai multă apă înseamnă o plantă mai mare?",
      lab: {
        pots: [
          { id: "A", name: "Multă apă", place: "pervaz", watering: "high" },
          { id: "B", name: "Udată normal", place: "pervaz", watering: "normal" },
        ],
        day: 0,
      },
      options: [
        { text: "Da, A va crește mai mare", short: "Cea cu multă apă", pot: "A" },
        { text: "Nu, B va crește mai bine", short: "Cea udată normal", correct: true, pot: "B" },
        { text: "Vor crește la fel" },
      ],
      run_to_day: 28,
      truth: [
        { is: "taller", a: "B", b: "A" },
        { is: "dead", pot: "A" },
      ],
      explain_after:
        "Prea multă apă a omorât planta A. Sămânța a stat în pământ îmbibat și abia a răsărit, iar rădăcinile, " +
        "fără aer, au putrezit și n-au mai putut trage apa: de asta s-a ofilit, deși stătea în apă. Planta B, udată normal, a crescut frumos.",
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
      goal: "Ai primit un umidometru: îl înfigi în pământ și îți arată cât de ud e acum. Măsoară ambele ghivece.",
      lab: {
        pots: [
          { id: "A", name: "Multă apă", place: "pervaz", watering: "high" },
          { id: "B", name: "Udată normal", place: "pervaz", watering: "normal" },
        ],
        day: 12,
      },
      explain_after:
        "La A pământul e îmbibat cu apă: sămânța stă în apă și încă n-a răsărit. La B e umed, cât trebuie, " +
        "iar planta a ieșit deja din pământ și își deschide frunzele.",
      scene: {
        lead: "Ai primit un umidometru: arată cât de ud e pământul.",
        ask: "Atinge fiecare ghiveci ca să măsori.",
        explain: "În pământul prea ud, sămânța nu are aer și încă n-a răsărit. În cel umed, planta a ieșit deja.",
      },
    },
    {
      kind: "microscope",
      id: "stomate",
      goal:
        "Planta A n-a fost udată de 4 zile. Uită-te la stomate, găurelele din frunză: prin ele intră aerul din care " +
        "planta își face hrana și ies vapori de apă.",
      lab: {
        pots: [
          { id: "A", name: "Neudată", place: "pervaz", dry_from_day: 14 },
          { id: "B", name: "Udată", place: "pervaz" },
        ],
        day: 18,
      },
      zone: "stomata",
      look_at: ["A", "B"],
      look_for: "Cum sunt stomatele: deschise sau închise? Uită-te și la cealaltă plantă.",
      question: "Cum o ajută stomatele pe planta A?",
      options: [
        { text: "Deschise, trag apă din aer" },
        { text: "Închise, păstrează apa din frunză", short: "Închise, țin apa în frunză", correct: true },
        { text: "Închise, opresc lumina prea puternică", short: "Închise, opresc lumina" },
      ],
      truth: [
        { is: "alive", pot: "A" },
        { is: "max_stomata", pot: "A", value: 0.2 },
        { is: "min_stomata", pot: "B", value: 0.9 },
      ],
      explain_after:
        "Stomatele plantei A sunt închise: nu mai ies vapori, deci planta păstrează apa care i-a mai rămas. Dar nu " +
        "mai intră nici dioxidul de carbon din aer, așa că nu-și mai poate face hrana.",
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
      goal:
        "Sămânța din ghiveciul A stă în apă de 12 zile. Salveaz-o: alege altă udare pentru A și pornește timpul " +
        "până în ziua 30.",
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
      hints: [
        "Măsoară umiditatea la A și la B. Cum ar trebui să fie pământul?",
        "Planta B a crescut frumos cu udare normală.",
      ],
      explain_after:
        "Ai salvat-o! Pământul s-a zvântat cât să intre aer printre bobițe, rădăcinile s-au refăcut și planta " +
        "a crescut. Apa trebuie să fie cât trebuie: nici prea puțină, nici prea multă.",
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
  summary:
    "Planta are nevoie de apă cât trebuie: prea puțină o ofilește și îi închide stomatele, iar prea multă îi " +
    "sufocă rădăcinile, care au nevoie și de aer.",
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
