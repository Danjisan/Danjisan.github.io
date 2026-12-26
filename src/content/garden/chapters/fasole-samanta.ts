import type { GardenMiniLesson, PotSetup } from "./types";

/** A stă în pământ uscat și nu o udă nimeni; B e udată normal. */
const POTS: PotSetup[] = [
  { id: "A", name: "Uscat", place: "pervaz", watering: "manual", dry_soil: true },
  { id: "B", name: "Umed", place: "pervaz" },
];

/** Mini-lecția „Sămânța” (prima din capitolul de bază): ce o trezește și din ce trăiește până iese la lumină. */
export const LESSON_SAMANTA: GardenMiniLesson = {
  id: "fasole-samanta",
  title: "Sămânța",
  difficulty: 1,
  steps: [
    {
      kind: "concept",
      id: "planta-care-doarme",
      title: "O plantă care doarme",
      text: "Un bob de fasole pare o pietricică. De fapt, înăuntru doarme o plantă foarte mică, cu hrana ei lângă ea.",
      aside:
        "Desfă un bob înmuiat peste noapte: se rupe în două jumătăți groase, iar între ele vezi plăntuța. " +
        "Jumătățile se numesc cotiledoane și sunt pline de hrană.",
      lab: { pots: [{ id: "B", place: "pervaz" }], day: 0 },
      scene: {
        lead: "Un bob de fasole pare o pietricică, dar înăuntru doarme o plantă foarte mică.",
        ask: "Atinge sămânța, ca să vezi ce mai are în ea.",
        spot: {
          zone: "seed",
          lens: true,
          label: "Vezi sămânța la microscop",
          text: "Granulele colorate cu albastru sunt amidon:",
          strong: "hrana pe care sămânța o are la ea.",
        },
      },
    },
    {
      kind: "predict",
      id: "uscat-sau-umed",
      question: "Două semințe la fel: A în pământ uscat, B în pământ umed. Ce vezi după 10 zile?",
      lab: { pots: POTS, day: 0 },
      options: [
        { text: "Răsar amândouă, că au hrană în ele", short: "Răsar amândouă: au hrană" },
        { text: "Răsare doar B, iar A nu pornește", short: "Răsare doar cea din pământ umed", correct: true },
        { text: "Niciuna: 10 zile sunt prea puține", short: "Niciuna: e prea devreme" },
      ],
      run_to_day: 10,
      truth: [
        { is: "alive", pot: "A" },
        { is: "max_germination", pot: "A", value: 0.02 },
        { is: "min_height", pot: "B", value: 1 },
      ],
      explain_after: "Sămânța A are și ea hrană, dar fără apă nu o poate folosi. Nu a murit: așteaptă. Hai să vedem ce schimbă apa.",
      scene: {
        lead: "Două semințe la fel, una în pământ uscat și una în pământ umed.",
        ask: "Ce vezi după 10 zile?",
        explain: "Sămânța din pământul uscat n-a murit: așteaptă. Are hrană, dar fără apă nu o poate folosi.",
      },
    },
    {
      kind: "microscope",
      id: "ce-face-apa",
      goal: "Ne întoarcem în ziua 4. Uită-te la microscop în fiecare sămânță: hrana ei, amidonul, se vede albastru-închis.",
      lab: { pots: POTS, day: 4 },
      zone: "seed",
      look_at: ["A", "B"],
      look_for: "Apasă „Compară”. În care sămânță sunt celulele mai mari? La ×400, uită-te și la granulele de amidon: au toate gropițe albe?",
      question: "Ce a pățit sămânța B?",
      options: [
        { text: "A primit amidon din pământ", short: "A luat amidon din pământ" },
        { text: "S-a umflat și începe să-și folosească amidonul", short: "S-a umflat și își folosește hrana", correct: true },
        { text: "Și-a terminat tot amidonul", short: "Și-a terminat hrana" },
      ],
      truth: [
        { is: "max_germination", pot: "A", value: 0.02 },
        { is: "min_germination", pot: "B", value: 0.8 },
        { is: "min_starch", pot: "B", value: 0.95 },
      ],
      explain_after:
        "În B a intrat apă, iar celulele s-au umflat: sunt mai mari și netede. Abia acum sămânța poate schimba amidonul " +
        "în zahăr: de aceea granulele au gropițe. În A celulele au rămas mici, uscate și încrețite.",
      scene: {
        look: "Ne întoarcem în ziua 4. Atinge o sămânță, ca să vezi ce a făcut apa în ea.",
        lead: "Compară mărimea celulelor și caută gropițe albe în amidon.",
        ask: "Ce a pățit sămânța din pământul umed?",
        explain: "Apa a umflat celulele. Gropițele arată că amidonul se schimbă în zahăr, cu care planta crește.",
      },
    },
    {
      kind: "microscope",
      id: "hrana-rasadului",
      goal: "Ziua 10: planta B tocmai iese din pământ. Uită-te din nou în sămânța ei.",
      lab: { pots: [{ id: "B", name: "Umed", place: "pervaz" }], day: 10 },
      zone: "seed",
      look_at: ["B"],
      look_for: "În ziua 4, celulele erau pline de amidon. Cât a mai rămas acum?",
      question: "Ca să crească, planta are nevoie de hrană. De unde a luat-o cât a stat sub pământ?",
      options: [
        { text: "Din pământ, prin rădăcini", short: "Cu hrană din pământ" },
        { text: "De la soare: și-a făcut-o singură", short: "Cu hrană făcută la soare" },
        { text: "Din sămânță: a folosit amidonul", short: "Cu amidonul din sămânță", correct: true },
      ],
      truth: [
        { is: "max_starch", pot: "B", value: 0.6 },
        { is: "min_starch", pot: "B", value: 0.33 },
        { is: "max_chlorophyll", pot: "B", value: 0.1 },
      ],
      explain_after:
        "Sub pământ e întuneric, iar din pământ rădăcina ia apă și săruri, nu hrană gata făcută. Hrana a venit din " +
        "amidonul din sămânță. Când se termină, trebuie să aibă deja frunze verzi, ca să-și facă singură hrana.",
      scene: {
        look: "Ziua 10: planta tocmai iese din pământ. Atinge din nou sămânța ei.",
        lead: "În ziua 4, celulele erau pline de amidon. Acum a rămas cam jumătate.",
        ask: "Cu ce s-a hrănit planta sub pământ?",
        explain: "Din pământ ia apă și săruri, nu hrană gata făcută. Până se termină amidonul, îi cresc frunze verzi, care fac hrană.",
      },
    },
    {
      kind: "experiment",
      id: "trezeste-samanta",
      goal: "Sămânța A așteaptă de 10 zile. Trezește-o: alege udarea ca planta să aibă cel puțin 5 cm în ziua 25.",
      lab: { pots: POTS, day: 10 },
      control: { kind: "watering", pot: "A", options: ["low", "normal", "high"] },
      tools: ["moisture", "microscope"],
      micro_zones: ["seed"],
      run_to_day: 25,
      win: [
        { is: "alive", pot: "A" },
        { is: "min_height", pot: "A", value: 5 },
      ],
      hints: ["Măsoară umiditatea la B. Ei i-a mers bine.", "Sămânța are nevoie de apă, dar și de aer."],
      explain_after:
        "Ai trezit-o! Deși a stat uscată 10 zile, a pornit imediat ce a primit apă. De aceea putem păstra " +
        "boabele uscate din vară până în primăvară.",
      fail_feedback: [
        {
          when: [{ is: "max_germination", pot: "A", value: 0.02 }],
          text: "Sămânța tot așteaptă: nu a primit apă.",
        },
        {
          when: [{ is: "max_health", pot: "A", value: 0.6 }],
          text: "Sămânța putrezește: pământul e plin de apă și nu mai are aer.",
        },
        {
          when: [{ is: "alive", pot: "A" }],
          text: "A pornit, dar crește prea încet: apa e cam puțină.",
        },
      ],
      explain_fail: "Planta nu a crescut destul. Încearcă altă udare.",
      solution: { day: 10, option: "normal" },
      scene: {
        lead: "Sămânța ta așteaptă de 10 zile în pământ uscat.",
        ask: "Alege cât o uzi, ca în ziua 25 să aibă cel puțin 5 cm.",
        won: "Ai trezit-o!",
        explain: "A pornit imediat ce a primit apă. De aceea putem păstra boabele uscate din vară până în primăvară.",
        hints: [
          "Pornește umidometrul din dreapta și uită-te la cealaltă plantă. Ei i-a mers bine.",
          "Sămânța are nevoie de apă, dar și de aer. Prea multă apă umple golurile din pământ.",
        ],
      },
    },
  ],
  summary:
    "Sămânța e o plantă mică, cu hrana ei. Apa o trezește, iar până iese la lumină planta crește din amidonul " +
    "din sămânță. Fără apă așteaptă, iar cu prea multă putrezește.",
  unlocksTools: ["microscope"],
  scene_end: {
    lab: {
      pots: [
        { id: "A", place: "pervaz", watering: "manual", dry_soil: true, later: [{ day: 10, watering: "normal" }] },
        { id: "B", name: "Umed", place: "pervaz" },
      ],
      day: 25,
    },
    text: "Sămânța e o plantă mică, cu hrana ei. Apa o trezește, iar până iese la lumină crește din amidonul din ea.",
  },
};
