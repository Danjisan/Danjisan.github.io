import type { GardenMiniLesson } from "./types";

/** Toate instrumentele, la fiecare caz: elevul alege singur cu ce cercetează. */
const TOOLS = ["luxmeter", "moisture", "ph", "thermometer", "microscope"] as const;
const ZONES = ["root", "nodule", "leaf", "stomata"] as const;

/**
 * Ce a aflat elevul în lecțiile de dinainte, cu cifrele pe care le-a văzut acolo pe aparate.
 * Aici aparatele arată doar cifra, fără „potrivit” sau „prea rece”: o judecă el, cu carnetul.
 */
const NOTEBOOK = [
  { from: "Lumina", text: "Pe pervaz sunt cam 12 000 lux, cât îi trebuie. Cu mult mai puțină lumină, planta se lungește și e palidă." },
  { from: "Apa", text: "Pământul bun are 40–75% umiditate. Peste 75% e îmbibat: rădăcinile n-au aer. Sub 15% e uscat." },
  { from: "Solul", text: "Fasolei îi place pH-ul între 6 și 7,2. În pământ acid, bacteriile din nodozități nu lucrează și frunzele se îngălbenesc." },
  { from: "Germinarea", text: "Sub 10 °C sămânța nu încolțește, iar planta crește foarte încet. Cel mai bine îi e la 18–28 °C." },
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
      },
    },
    {
      kind: "diagnose",
      id: "cazul-plantei-palide",
      goal:
        "Cazul 1. Planta A e mai înaltă decât B, dar e subțire și palidă. Amândouă sunt udate la fel. " +
        "Măsoară, compară cu carnetul, apoi tratează-o: în ziua 28 trebuie să fie verde.",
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
      explain_cause:
        "Luxmetrul arată puțină lumină în mijlocul camerei. Planta se lungește ca s-o caute și nu are destulă ca să " +
        "facă clorofilă: de aceea e înaltă, dar palidă.",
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
      goal:
        "Cazul 2. De o săptămână, frunzele lui A atârnă și încep să se îngălbenească. Cine are grijă de ea zice că " +
        "e de sete. Măsoară, compară cu carnetul, apoi salveaz-o: în ziua 30 trebuie să fie sănătoasă.",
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
      explain_cause:
        "Umidometrul arată pământul îmbibat. Rădăcinile nu mai au aer și nu mai pot trage apă: de aceea frunzele " +
        "atârnă ca de sete, deși apa e chiar prea multă. La microscop rădăcina e brună, cu puțini perișori.",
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
      goal:
        "Cazul 3. Planta A e verde și pare sănătoasă, dar de vreo zece zile aproape nu mai crește. Acum B e aproape " +
        "de două ori mai mare. Măsoară, compară cu carnetul, apoi ajut-o: în ziua 32 trebuie să aibă cel puțin 14 cm.",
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
      explain_cause:
        "Lumina, apa și pământul sunt bune, dar termometrul arată doar 9 °C la rădăcină: e lângă geamul rece. " +
        "La frig, planta face totul foarte încet. Nu se vede pe frunze, doar pe cât crește.",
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
      goal:
        "Cazul 4. Planta A stă sub o lampă de creștere, dar frunzele i se îngălbenesc de câteva zile. " +
        "De data asta n-ai altă plantă cu care s-o compari: doar carnetul. În ziua 38 trebuie să fie din nou verde.",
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
      explain_cause:
        "pH-ul e 5: pământul e acid. Bacteriile din nodozități nu lucrează în el, așa că planta nu mai primește azot " +
        "și frunzele se îngălbenesc. Lampa nu e de vină: dă chiar mai multă lumină decât pervazul.",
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
      goal:
        "Cazul 5, cel mai greu. Din ziua 12, A s-a oprit din crescut, iar acum frunzele îi atârnă și se îngălbenesc. " +
        "B e bine. De data asta sunt două probleme deodată: găsește-le pe amândouă și repară-le. În ziua 32, A trebuie " +
        "să fie sănătoasă și să aibă cel puțin 11 cm.",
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
      explain_cause:
        "Pământul e îmbibat și rece: 9 °C. Rădăcinile n-au aer, de aceea frunzele atârnă, iar frigul o oprește din crescut. " +
        "Pământul rece și ud e cel mai periculos: acolo rădăcinile putrezesc repede.",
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
};
