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
      title: "Ajutoarele din rădăcini",
      text:
        "Ca să facă frunze verzi, planta are nevoie și de azot. Fasolea îl primește de la niște bacterii care " +
        "locuiesc în rădăcinile ei, în umflături mici numite nodozități.",
      aside:
        "Aerul e plin de azot, dar plantele nu îl pot folosi direct. Bacteriile din nodozități (Rhizobium) pot: îl " +
        "iau din aer și îl dau plantei, iar planta le dă zahăr. Amândouă câștigă.",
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
      goal: "Două ghivece cu pământ diferit. Ai primit un pH-metru: îți arată cât de acid e pământul. Măsoară-le pe amândouă.",
      lab: {
        pots: [
          { id: "A", name: "Solul 1", place: "pervaz", soil: "acid" },
          { id: "B", name: "Solul 2", place: "pervaz", soil: "neutru" },
        ],
        day: 0,
        hide_soil: true,
      },
      explain_after:
        "În ghiveciul A pământul e acid. pH-ul mic înseamnă acid, ca zeama de lămâie; 7 e neutru, ca apa curată; peste 7 e bazic, ca apa cu săpun. " +
        "Bacteriile din nodozități trăiesc greu în pământ acid.",
      scene: {
        lead: "Ai primit un pH-metru: arată cât de acid e solul, adică pământul.",
        ask: "Atinge fiecare ghiveci ca să măsori.",
        explain: "Solul acid e acru, ca zeama de lămâie. Bacteriile bune trăiesc greu în el; le place cel neutru.",
      },
    },
    {
      kind: "predict",
      id: "acid-sau-neutru",
      question:
        "Două semințe la fel, pe pervaz, udate la fel. Doar că A stă în pământ acid, iar B în pământ neutru. Cum va fi planta A după o lună?",
      lab: {
        pots: [
          { id: "A", name: "Sol acid", place: "pervaz", soil: "acid" },
          { id: "B", name: "Sol neutru", place: "pervaz", soil: "neutru" },
        ],
        day: 0,
      },
      options: [
        { text: "La fel ca B: au aceeași lumină și apă", short: "La fel ca cealaltă" },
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
      explain_after:
        "La început au crescut la fel, din rezerva seminței. Apoi planta A a rămas în urmă, iar frunzele ei de jos " +
        "s-au îngălbenit, deși are lumină și apă. Hai să vedem ce s-a întâmplat în rădăcinile ei.",
      scene: {
        lead: "Două semințe la fel, cu aceeași lumină și apă, dar în soluri diferite.",
        ask: "Cum va fi planta din solul acid?",
        explain: "A crescut mai puțin și e gălbuie, deși are lumină și apă. Hai să vedem ce s-a întâmplat la rădăcină.",
      },
    },
    {
      kind: "microscope",
      id: "nodozitati",
      goal: "Ce s-a întâmplat în rădăcini? Uită-te la nodozitățile celor două plante. Bacteriile bune dau celulelor culoarea roz.",
      lab: {
        pots: [
          { id: "A", name: "Sol acid", place: "pervaz", soil: "acid" },
          { id: "B", name: "Sol neutru", place: "pervaz", soil: "neutru" },
        ],
        day: 30,
      },
      zone: "nodule",
      look_at: ["A", "B"],
      look_for: "Câte celule roz, pline de bacterii, vezi aici? Uită-te și la cealaltă plantă.",
      question: "De ce s-a îngălbenit planta A?",
      options: [
        { text: "Are prea multe bacterii, care îi iau hrana", short: "Prea multe bacterii îi iau hrana" },
        { text: "Pământul acid i-a ars frunzele", short: "Solul acid i-a ars frunzele" },
        { text: "Are puține bacterii, deci primește puțin azot", short: "Puține bacterii, deci puțin azot", correct: true },
      ],
      truth: [
        { is: "max_nodulation", pot: "A", value: 0.35 },
        { is: "min_nodulation", pot: "B", value: 0.7 },
      ],
      explain_after:
        "În pământ acid, bacteriile Rhizobium trăiesc greu, așa că nodozitățile plantei A sunt aproape goale. Așa " +
        "primește puțin azot, iar puținul pe care îl are îl mută din frunzele vechi în cele noi.",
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
      goal: "Ajută planta A să înverzească: schimbă-i pământul și pornește timpul până în ziua 50.",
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
      hints: ["Măsoară pH-ul la A și la B. Care plantă o duce mai bine?", "Bacteriilor le place pământul nici prea acid, nici prea bazic."],
      explain_after:
        "Ai ajutat-o! În pământ neutru bacteriile s-au înmulțit, nodozitățile au devenit roz și planta a primit din " +
        "nou azot. Grădinarii fac la fel: presară var peste pământul prea acid.",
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
  summary:
    "Bacteriile din nodozități îi dau fasolei azot, iar fasolea le dă zahăr. În pământ prea acid sau prea bazic " +
    "bacteriile trăiesc greu, iar planta rămâne mică și galbenă.",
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
