import type { DiagnoseStep, GardenMiniLesson } from "./types";

/** Toate instrumentele, la fiecare caz: elevul alege singur cu ce cercetează. */
const TOOLS = ["luxmeter", "moisture", "ph", "thermometer", "microscope"] as const;
const ZONES = ["root", "nodule", "leaf", "stomata"] as const;

/**
 * Ce a aflat elevul în lecțiile de dinainte, cu cifrele pe care le-a văzut acolo pe aparate.
 * Aici aparatele arată doar cifra, fără „potrivit” sau „prea rece”: o judecă el, cu carnetul.
 */
const NOTEBOOK: DiagnoseStep["notebook"] = [
  { from: "Lumina", tool: "luxmeter", text: "Pe pervaz sunt cam 12 000 lux, cât îi trebuie. Cu mult mai puțină lumină, planta se lungește și e palidă." },
  { from: "Apa", tool: "moisture", text: "Pământul bun are 40–75% umiditate. Peste 75% e prea ud: rădăcinile n-au aer. Sub 15% e uscat." },
  { from: "Solul", tool: "ph", text: "Fasolei îi place pH-ul între 6 și 7,2. În pământ acid bacteriile trăiesc greu, iar frunzele se îngălbenesc." },
  { from: "Germinarea", tool: "thermometer", text: "Sub 10 °C sămânța nu încolțește, iar planta crește foarte încet. Cel mai bine îi e la 18–28 °C." },
];

/** Mini-lecția „Detectivul de plante”: ultima din capitolul de bază; o plantă suferă și afli singur de ce. */
export const LESSON_DETECTIV: GardenMiniLesson = {
  id: "fasole-detectiv",
  title: "Detectivul de plante",
  difficulty: 2,
  steps: [
    {
      kind: "concept",
      id: "cum-lucreaza-un-detectiv",
      title: "Cum lucrează un detectiv",
      text:
        "Planta nu-ți poate spune ce o doare. Te uiți la ea și te gândești ce ar putea fi, apoi verifici cu aparatele. " +
        "Ai doar câteva măsurători pe caz, așa că alege-le cu grijă. Aparatele arată doar cifre: în carnet scrie ce e bine.",
      aside:
        "Același semn poate avea cauze diferite. Frunzele care atârnă pot fi de sete, dar și de prea multă apă. " +
        "De aceea un detectiv nu ghicește: verifică.",
      lab: {
        pots: [
          { id: "A", place: "pervaz", later: [{ day: 12, watering: "high" }] },
          { id: "B", place: "pervaz" },
        ],
        day: 20,
        hide_names: true,
      },
      scene: {
        lead: "Planta nu-ți poate spune ce o doare. Te uiți la ea, o măsori și compari cu ce scrie în carnet.",
        ask: "Ai puține măsurători la fiecare caz, așa că alege-le cu grijă.",
      },
    },
    {
      kind: "diagnose",
      id: "cazul-plantei-palide",
      goal: "Planta A e mai înaltă decât B, dar e subțire și palidă. Amândouă sunt udate la fel.",
      lab: {
        pots: [
          { id: "A", place: "camera" },
          { id: "B", place: "pervaz" },
        ],
        day: 16,
        hide_names: true,
      },
      pot: "A",
      notebook: NOTEBOOK,
      causes: ["light"],
      measurements: 3,
      symptom: [
        { is: "taller", a: "A", b: "B" },
        { is: "max_chlorophyll", pot: "A", value: 0.7 },
        { is: "min_chlorophyll", pot: "B", value: 0.85 },
      ],
      explain_cause: "Da, lumina! E puțină, iar planta se lungește ca s-o caute.",
      treat: "Mută-o unde îi e mai bine: în ziua 28 trebuie să fie verde.",
      tools: [...TOOLS],
      micro_zones: [...ZONES],
      control: { kind: "place", pot: "A", options: ["camera", "pervaz", "dulap"] },
      run_to_day: 28,
      win: [{ is: "min_chlorophyll", pot: "A", value: 0.75 }],
      hints: ["Compară cu B, care e sănătoasă: ce măsurătoare iese altfel la A?"],
      explain_after: "S-a înverzit! Pe pervaz are destulă lumină ca să-și facă singură hrana.",
      fail_feedback: [
        { when: [{ is: "dead", pot: "A" }], text: "În dulap, fără lumină, planta și-a terminat rezerva și a murit." },
      ],
      explain_fail: "Planta e tot palidă: lumina e încă prea puțină.",
      solution: { day: 16, option: "pervaz" },
    },
    {
      kind: "diagnose",
      id: "cazul-frunzelor-ofilite",
      goal: "De o săptămână, frunzele plantei A atârnă și se îngălbenesc. Cine o îngrijește zice că îi e sete.",
      lab: {
        pots: [
          { id: "A", place: "pervaz", later: [{ day: 12, watering: "high" }] },
          { id: "B", place: "pervaz" },
        ],
        day: 20,
        hide_names: true,
      },
      pot: "A",
      notebook: NOTEBOOK,
      causes: ["wet"],
      measurements: 3,
      symptom: [
        { is: "max_health", pot: "A", value: 0.75 },
        { is: "max_stomata", pot: "A", value: 0.6 },
        { is: "alive", pot: "A" },
      ],
      explain_cause: "Da, prea multă apă! Fără aer, rădăcinile nu mai pot trage apa, așa că frunzele atârnă ca de sete.",
      treat: "Schimbă udarea: în ziua 30 trebuie să fie sănătoasă.",
      tools: [...TOOLS],
      micro_zones: [...ZONES],
      control: { kind: "watering", pot: "A", options: ["low", "normal", "high"] },
      run_to_day: 30,
      win: [
        { is: "alive", pot: "A" },
        { is: "min_health", pot: "A", value: 0.9 },
      ],
      hints: ["Nu te lua după ce zice lumea: măsoară umiditatea pământului."],
      explain_after: "Și-a revenit! Rădăcinile au primit din nou aer, iar frunzele s-au ridicat.",
      fail_feedback: [
        { when: [{ is: "dead", pot: "A" }], text: "Cu și mai multă apă, rădăcinile s-au sufocat de tot și planta a murit." },
      ],
      explain_fail: "Planta tot suferă: pământul e încă prea ud.",
      solution: { day: 20, option: "normal" },
    },
    {
      kind: "diagnose",
      id: "cazul-plantei-care-sta",
      goal: "Planta A e verde și pare sănătoasă, dar de zece zile aproape nu mai crește.",
      lab: {
        pots: [
          { id: "A", place: "pervaz", later: [{ day: 12, warmth: "rece" }] },
          { id: "B", place: "pervaz" },
        ],
        day: 22,
        hide_names: true,
      },
      pot: "A",
      notebook: NOTEBOOK,
      causes: ["cold"],
      measurements: 4,
      symptom: [
        { is: "taller", a: "B", b: "A" },
        { is: "min_chlorophyll", pot: "A", value: 0.9 },
        { is: "min_health", pot: "A", value: 0.95 },
      ],
      explain_cause: "Da, frigul! La 9 °C planta face totul foarte încet. Pe frunze nu se vede, doar pe cât crește.",
      treat: "Încălzește-o: în ziua 32 trebuie să aibă cel puțin 14\u00a0cm.",
      tools: [...TOOLS],
      micro_zones: [...ZONES],
      control: { kind: "warmth", pot: "A", options: ["rece", "normal", "cald"] },
      run_to_day: 32,
      win: [{ is: "min_height", pot: "A", value: 14 }],
      hints: ["Lumina, apa și pH-ul ies la fel ca la B. Ce n-ai măsurat încă?"],
      explain_after: "A pornit din nou! La căldură, planta crește iar repede.",
      explain_fail: "Planta tot crește foarte încet: îi e încă frig.",
      solution: { day: 22, option: "normal" },
    },
    {
      kind: "diagnose",
      id: "cazul-plantei-galbene",
      goal: "Planta stă sub o lampă, dar frunzele i se îngălbenesc. Acum n-ai cu cine s-o compari: doar carnetul.",
      lab: { pots: [{ id: "A", place: "lampa", soil: "acid" }], day: 24, hide_names: true },
      pot: "A",
      causes: ["acid"],
      measurements: 2,
      notebook: NOTEBOOK,
      symptom: [
        { is: "max_chlorophyll", pot: "A", value: 0.68 },
        { is: "max_nodulation", pot: "A", value: 0.3 },
        { is: "min_health", pot: "A", value: 0.95 },
      ],
      explain_cause: "Da, pământul acid! Bacteriile din nodozități trăiesc greu în el și nu-i mai dau azot. Lampa nu e de vină.",
      treat: "Schimbă-i pământul: în ziua 38 trebuie să fie verde.",
      tools: [...TOOLS],
      micro_zones: [...ZONES],
      control: { kind: "soil", pot: "A", options: ["acid", "neutru", "bazic"] },
      run_to_day: 38,
      win: [{ is: "min_chlorophyll", pot: "A", value: 0.75 }],
      hints: [
        "Galben poate veni de la puțină lumină sau de la pământ. Uită-te la microscop la nodozități: sunt pline de bacterii?",
      ],
      explain_after: "S-a înverzit! În pământ neutru, bacteriile au umplut iar nodozitățile și îi dau azot.",
      explain_fail: "Frunzele sunt tot galbene: pământul încă nu-i place.",
      solution: { day: 24, option: "neutru" },
    },
    {
      kind: "diagnose",
      id: "cazul-cu-doua-cauze",
      goal: "Cel mai greu. Planta A s-a oprit din crescut, iar frunzele îi atârnă și se îngălbenesc. Are două probleme deodată.",
      lab: {
        pots: [
          { id: "A", place: "pervaz", later: [{ day: 12, warmth: "rece", watering: "high" }] },
          { id: "B", place: "pervaz" },
        ],
        day: 20,
        hide_names: true,
      },
      pot: "A",
      causes: ["wet", "cold"],
      measurements: 4,
      notebook: NOTEBOOK,
      symptom: [
        { is: "taller", a: "B", b: "A" },
        { is: "max_health", pot: "A", value: 0.75 },
        { is: "alive", pot: "A" },
      ],
      explain_cause: "Da, apa și frigul! Rădăcinile n-au aer, iar în pământ rece și ud putrezesc repede.",
      treat: "Repară-le pe amândouă: în ziua 32 trebuie să fie sănătoasă și să aibă 11\u00a0cm.",
      tools: [...TOOLS],
      micro_zones: [...ZONES],
      control: { kind: "watering", pot: "A", options: ["low", "normal", "high"] },
      second_control: { kind: "warmth", pot: "A", options: ["rece", "normal", "cald"] },
      run_to_day: 32,
      win: [
        { is: "alive", pot: "A" },
        { is: "min_health", pot: "A", value: 0.9 },
        { is: "min_height", pot: "A", value: 11 },
      ],
      hints: [
        "Frunzele care atârnă sunt un indiciu, iar faptul că nu crește e altul. Fiecare poate veni de la altceva.",
        "Ai reparat una și tot nu e bine? Uită-te din nou la ce n-ai schimbat.",
      ],
      explain_after: "Ai rezolvat cazul cel mai greu! Planta are iar aer la rădăcini și destulă căldură ca să crească.",
      fail_feedback: [
        { when: [{ is: "dead", pot: "A" }], text: "A putrezit: pământul a rămas îmbibat cu apă, iar rădăcinile nu au mai avut aer." },
        {
          when: [{ is: "min_health", pot: "A", value: 0.9 }],
          text: "E sănătoasă acum, dar tot n-a crescut destul: îi e încă frig.",
        },
      ],
      explain_fail: "Planta tot suferă: una dintre probleme a rămas.",
      solution: { day: 20, option: "normal" },
      second_solution: { day: 20, option: "normal" },
    },
  ],
  summary:
    "Un detectiv nu ghicește: se gândește ce ar putea fi, măsoară și compară cu ce știe. Același semn poate avea " +
    "cauze diferite, unele probleme nu se văd pe frunze, iar uneori sunt două deodată.",
  scene_end: {
    lab: {
      pots: [
        { id: "A", place: "pervaz" },
        { id: "B", place: "pervaz" },
      ],
      day: 32,
      hide_names: true,
    },
    text: "Un detectiv nu ghicește: măsoară și compară cu ce știe. Același semn poate avea cauze diferite.",
  },
};
