import type { GardenMiniLesson, PotSetup } from "./types";

/** A stă lângă un geam rece, iarna; B e pe pervaz, în camera caldă. */
const COLD: PotSetup[] = [
  { id: "A", name: "Lângă geam", place: "pervaz", warmth: "rece" },
  { id: "B", name: "În cameră", place: "pervaz" },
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
      lab: { pots: [{ id: "B", place: "pervaz" }], day: 6 },
      scene: {
        lead: "Sămânța a băut apă, iar coaja a crăpat. Primul iese vârful rădăcinii și coboară în pământ.",
        ask: "Uită-te prin peretele ghiveciului.",
      },
    },
    {
      kind: "microscope",
      id: "varful-radacinii",
      lab: { pots: [{ id: "B", place: "pervaz" }], day: 6 },
      zone: "root",
      look_at: ["B"],
      options: [
        { text: "În căpăcelul de jos" },
        { text: "La celulele mici de deasupra lui", correct: true },
        { text: "Sus, lângă sămânță" },
      ],
      truth: [
        { is: "alive", pot: "B" },
        { is: "min_germination", pot: "B", value: 1 },
      ],
      scene: {
        look: "Rădăcina se lungește în fiecare zi. Atinge vârful ei, ca să vezi cum.",
        lead: "Jos e un căpăcel, deasupra lui celule mici, apoi celule lungi. La ×400, unele se împart în două.",
        ask: "Unde se fac celule noi?",
        explain: "Celulele mici se împart mereu, iar cele noi se lungesc și împing vârful în jos. Căpăcelul îl apără.",
      },
    },
    {
      kind: "predict",
      id: "lumina-sau-intuneric",
      lab: {
        pots: [
          { id: "A", place: "dulap" },
          { id: "B", place: "pervaz" },
        ],
        day: 0,
      },
      options: [
        { text: "Cea de pe pervaz, la lumină", pot: "B" },
        { text: "Cea din dulap, la întuneric", pot: "A" },
        { text: "Amândouă deodată", correct: true },
      ],
      run_to_day: 5,
      truth: [
        { is: "min_germination", pot: "A", value: 0.98 },
        { is: "min_germination", pot: "B", value: 0.98 },
      ],
      scene: {
        lead: "Două semințe la fel, udate la fel. Una stă în dulap, alta pe pervaz.",
        ask: "Care încolțește prima?",
        explain: "Sub pământ e oricum întuneric. Ca să încolțească, sămânța are nevoie de apă, căldură și aer, nu de lumină.",
      },
    },
    {
      kind: "measure",
      id: "termometrul",
      tool: "thermometer",
      lab: { pots: COLD, day: 5 },
      scene: {
        lead: "E iarnă, iar un ghiveci stă lângă un geam rece. Ai primit un termometru de sol.",
        ask: "Atinge fiecare ghiveci ca să măsori.",
        explain: "Sub 10 °C fasolea nu încolțește: sămânța de lângă geam așteaptă. La 21\u00a0°C, cealaltă a scos deja rădăcina.",
      },
    },
    {
      kind: "experiment",
      id: "pamant-cald",
      lab: { pots: COLD, day: 6 },
      control: { kind: "warmth", pot: "A", options: ["rece", "normal", "cald"] },
      tools: ["thermometer", "microscope"],
      micro_zones: ["seed", "root"],
      run_to_day: 18,
      win: [
        { is: "alive", pot: "A" },
        { is: "min_height", pot: "A", value: 2 },
      ],
      fail_feedback: [
        {
          when: [{ is: "max_germination", pot: "A", value: 0.02 }],
          text: "Sămânța tot așteaptă: pământul are sub 10 °C. Dacă mai stă mult așa, rece și udă, putrezește.",
        },
      ],
      explain_fail: "Planta nu a crescut destul. Încearcă altă temperatură.",
      solution: { day: 6, option: "normal" },
      scene: {
        lead: "Sămânța ta stă de 6 zile în pământ rece și n-a încolțit.",
        ask: "Alege cât de cald îi e, ca în ziua 18 să aibă cel puțin 2 cm.",
        won: "A pornit!",
        explain: "De aceea fasolea se seamănă abia în mai, când pământul s-a încălzit.",
        hints: [
          "Pornește termometrul din dreapta și uită-te la cealaltă plantă: acolo sămânța a încolțit.",
          "Fasolea încolțește de la 10 °C în sus, cel mai repede pe la 22–30 °C.",
        ],
      },
    },
  ],
  unlocksTools: ["thermometer"],
  scene_end: {
    lab: {
      pots: [
        { id: "A", place: "pervaz", warmth: "rece", later: [{ day: 6, warmth: "normal" }] },
        { id: "B", name: "În cameră", place: "pervaz" },
      ],
      day: 18,
    },
    text: "Ca să încolțească, sămânța are nevoie de apă, căldură și aer, nu de lumină. Prima iese rădăcina, care crește din vârf.",
  },
};
