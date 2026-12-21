import type { GardenMiniLesson, PotSetup } from "./types";

/** A stă lângă un geam rece, iarna; B e pe pervaz, în camera caldă. */
const COLD: PotSetup[] = [
  { id: "A", place: "pervaz", warmth: "rece" },
  { id: "B", place: "pervaz" },
];

/** Mini-lecția „Germinarea” (a doua din capitolul de bază): de ce are nevoie sămânța ca să încolțească. */
export const LESSON_GERMINAREA: GardenMiniLesson = {
  id: "fasole-germinarea",
  title: "Germinarea",
  difficulty: 1,
  steps: [
    {
      kind: "concept",
      id: "samanta-se-trezeste",
      title: "Sămânța se trezește",
      text:
        "Când încolțește, sămânța se umflă cu apă, iar coaja crapă. Primul iese vârful rădăcinii " +
        "și coboară în pământ. Uită-te prin peretele ghiveciului.",
      aside:
        "Rădăcina simte în ce parte trage greutatea și crește mereu în jos. Tulpina face invers: urcă, " +
        "îndoită ca un cârlig, ca să-și tragă după ea frunzele fără să le zgârie de pământ.",
      lab: { pots: [{ id: "B", place: "pervaz" }], day: 6 },
    },
    {
      kind: "predict",
      id: "lumina-sau-intuneric",
      question: "Două semințe la fel, udate la fel: A în dulap, la întuneric, B pe pervaz, la lumină. Care încolțește prima?",
      lab: {
        pots: [
          { id: "A", place: "dulap" },
          { id: "B", place: "pervaz" },
        ],
        day: 0,
      },
      options: [
        { text: "B, că are nevoie de lumină" },
        { text: "A, că întunericul e ca sub pământ" },
        { text: "Amândouă, aproape deodată", correct: true },
      ],
      run_to_day: 5,
      truth: [
        { is: "min_germination", pot: "A", value: 0.98 },
        { is: "min_germination", pot: "B", value: 0.98 },
      ],
      explain_after:
        "Au încolțit amândouă în aceeași zi. Sub pământ e oricum întuneric: ca să încolțească, sămânța are nevoie " +
        "de apă, căldură și aer, nu de lumină. Lumina contează abia după ce iese din pământ.",
    },
    {
      kind: "measure",
      id: "termometrul",
      tool: "thermometer",
      goal:
        "Ai primit un termometru de sol. A stă lângă un geam rece, iarna, iar B în camera caldă. " +
        "Au trecut 5 zile. Măsoară temperatura pământului la ambele ghivece.",
      lab: { pots: COLD, day: 5 },
      explain_after:
        "La A pământul are doar 9 °C. Fasolea nu încolțește sub 10 °C, așa că sămânța așteaptă. " +
        "La B, la 21 °C, a scos deja rădăcina.",
    },
    {
      kind: "microscope",
      id: "varful-radacinii",
      goal: "Ziua 6. Rădăcina lui B crește repede. Uită-te la microscop la vârful ei.",
      lab: { pots: [{ id: "B", place: "pervaz" }], day: 6 },
      zone: "root",
      look_at: ["B"],
      look_for:
        "La ×100 vezi vârful de jos în sus: un căpăcel, deasupra lui celule mici și pătrate, apoi celule tot mai lungi. " +
        "La ×400 se mărește doar zona cu celule mici: caută-le pe cele cu bastonașe mov, care se împart în două.",
      question: "Rădăcina se lungește în fiecare zi. În ce parte a ei se fac celule noi?",
      options: [
        { text: "În căpăcelul de jos" },
        { text: "Chiar deasupra căpăcelului, la celulele mici", correct: true },
        { text: "Sus, lângă sămânță" },
      ],
      truth: [
        { is: "alive", pot: "B" },
        { is: "min_germination", pot: "B", value: 1 },
      ],
      explain_after:
        "Chiar deasupra căpăcelului, celulele se împart mereu, apoi cele noi se lungesc și împing vârful în jos. " +
        "Căpăcelul, scufia, apără vârful cât împinge printre firele de pământ.",
    },
    {
      kind: "experiment",
      id: "pamant-cald",
      goal:
        "Sămânța A stă de 6 zile în pământul rece și n-a încolțit. Încălzește-i pământul, " +
        "ca în ziua 18 planta să aibă cel puțin 2 cm.",
      lab: { pots: COLD, day: 6 },
      control: { kind: "warmth", pot: "A", options: ["rece", "normal", "cald"] },
      tools: ["thermometer", "microscope"],
      micro_zones: ["seed", "root"],
      run_to_day: 18,
      win: [
        { is: "alive", pot: "A" },
        { is: "min_height", pot: "A", value: 2 },
      ],
      hints: ["Măsoară temperatura la B: acolo sămânța a încolțit.", "Fasolea încolțește de la 10 °C în sus, cel mai repede pe la 22–30 °C."],
      explain_after:
        "A pornit! De aceea fasolea se seamănă abia în mai, când pământul s-a încălzit. Grădinarii grăbiți " +
        "pun semințele la încolțit pe un covoraș încălzit.",
      fail_feedback: [
        {
          when: [{ is: "max_germination", pot: "A", value: 0.02 }],
          text: "Sămânța tot așteaptă: pământul are sub 10 °C. Dacă mai stă mult așa, rece și udă, putrezește.",
        },
      ],
      explain_fail: "Planta nu a crescut destul. Încearcă altă temperatură.",
      solution: { day: 6, option: "normal" },
    },
  ],
  summary:
    "Ca să încolțească, sămânța are nevoie de apă, căldură și aer, nu de lumină. Prima iese rădăcina, care " +
    "crește din vârf. Fasolea nu pornește sub 10 °C, iar în pământ rece și ud putrezește.",
  unlocksTools: ["thermometer"],
};
