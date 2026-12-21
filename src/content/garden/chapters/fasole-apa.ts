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
      title: "Apa ține planta dreaptă",
      text:
        "Rădăcinile iau apa din pământ, iar ea urcă prin tulpină până în frunze. Celulele pline cu apă " +
        "țin planta dreaptă. Fără apă, celulele se înmoaie și planta se ofilește.",
      aside:
        "Rădăcinile au nevoie și de aer, nu doar de apă. Printre bobițele de pământ sunt mici goluri cu aer; " +
        "când pământul e îmbibat, apa le umple și rădăcinile se sufocă.",
      lab: { pots: [{ id: "B", place: "pervaz", watering: "normal" }], day: 20 },
    },
    {
      kind: "predict",
      id: "mai-multa-apa",
      question:
        "Două ghivece pe pervaz: A primește multă apă, B o udare normală. Mai multă apă înseamnă o plantă mai mare?",
      lab: {
        pots: [
          { id: "A", place: "pervaz", watering: "high" },
          { id: "B", place: "pervaz", watering: "normal" },
        ],
        day: 0,
      },
      options: [
        { text: "Da, A va crește mai mare" },
        { text: "Nu, B va crește mai bine", correct: true },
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
    },
    {
      kind: "measure",
      id: "umidometrul",
      tool: "moisture",
      goal: "Ai primit un umidometru: îl înfigi în pământ și îți arată cât de ud e acum. Măsoară ambele ghivece.",
      lab: {
        pots: [
          { id: "A", place: "pervaz", watering: "high" },
          { id: "B", place: "pervaz", watering: "normal" },
        ],
        day: 12,
      },
      explain_after:
        "La A pământul e îmbibat cu apă: sămânța stă în apă și încă n-a răsărit. La B e umed, cât trebuie, " +
        "iar planta a ieșit deja din pământ și își deschide frunzele.",
    },
    {
      kind: "experiment",
      id: "salveaza-planta-uda",
      goal:
        "Sămânța din ghiveciul A stă în apă de 12 zile. Salveaz-o: alege altă udare pentru A și pornește timpul " +
        "până în ziua 30.",
      lab: {
        pots: [
          { id: "A", place: "pervaz", watering: "high" },
          { id: "B", place: "pervaz", watering: "normal" },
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
    },
  ],
  summary:
    "Planta are nevoie de apă cât trebuie: prea puțină o încetinește și o ofilește, iar prea multă îi " +
    "sufocă rădăcinile, care au nevoie și de aer.",
  unlocksTools: ["moisture"],
};
