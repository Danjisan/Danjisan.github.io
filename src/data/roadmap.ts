export type ChapterStatus = "documenting" | "current" | "planned";

/** Fereastra care se deschide la click pe bulină. Secțiunile lipsă nu se afișează. */
export interface ChapterDetails {
  /** „Ce ne-am întrebat” */
  question: string;
  /** „Ce am făcut” */
  did: string[];
  /** „Ce am aflat” */
  learned?: string[];
  /** „Ce mai avem de dovedit” */
  toProve?: string[];
  /** „Vezi și” — articole, clipuri; se deschid în tab nou */
  links?: { label: string; url: string }[];
}

export interface RoadmapChapter {
  id: string;
  /** Ce apare în cerc când nu există imagine, ex. "TRL 1" */
  mark: string;
  title: string;
  /** Numele nivelului, pe înțelesul tuturor */
  subtitle?: string;
  /** Rezumatul de pe drum: 1–2 fraze */
  summary: string;
  status: ChapterStatus;
  details?: ChapterDetails;
  /** Cale către imagine, ex. "/roadmap/concept.webp" (fișier pus în public/roadmap/) */
  image?: string;
}

/**
 * Povestea ColabMe, pe capitole, în ordinea de pe drum.
 * Adaugă / editează intrări aici — pagina se actualizează automat.
 */
export const ROADMAP_CHAPTERS: RoadmapChapter[] = [
  {
    id: "trl-1",
    mark: "TRL 1",
    title: "De la ce am plecat",
    subtitle: "Principiile de bază",
    summary:
      "La școală ni se dicta lecția din manual și nu puteam încerca nimic cu mâinile noastre. Am vrut un laborator în care ai voie să strici.",
    status: "documenting",
    details: {
      question: "Cum ar arăta învățarea dacă ai putea încerca orice, fără ca o greșeală să coste?",
      did: [
        "Am plecat de la experiența noastră: lipsa practicii, din școală până în facultate.",
        "Am pus în centru învățarea prin încercare: faci, greșești, vezi ce s-a întâmplat, mai încerci o dată.",
        "Am ales simularea, fiindcă face accesibile și experimentele scumpe sau periculoase, fără deșeuri nocive.",
      ],
      learned: [
        "Când înveți doar teorie, poți lua note bune fără să înțelegi cum funcționează lucrurile.",
      ],
      links: [
        {
          label: "Povestea noastră în Școala9 (decembrie 2023)",
          url: "https://www.scoala9.ro/alt-scoala-laboratorul-de-chimie-biologie-sau-fizica-intr-o-aplicatie-pe/1819",
        },
      ],
    },
  },
  {
    id: "trl-2",
    mark: "TRL 2",
    title: "Ideea prinde formă",
    subtitle: "Conceptul",
    summary:
      "Am gândit un laborator pe telefon și pe calculator, în care lecțiile devin joc, iar în loc de teme primești provocări.",
    status: "documenting",
    details: {
      question: "Cum transformi programa de științe într-un joc din care chiar înveți?",
      did: [
        "Am ales de unde începem: biologie de clasa a V-a, fizică de a VI-a și chimie de a VII-a.",
        "Am gândit laboratorul pentru telefon, cu realitate augmentată, și pentru calculator.",
        "Am legat lecțiile într-o poveste: o rachetă, un robot care te ajută și o planetă asemănătoare Pământului.",
        "Am păstrat legătura cu lumea reală: ce construiești pe ecran poți monta și pe masă.",
      ],
      links: [
        {
          label: "Demo-ul aplicației, cu povestea și laboratorul (4 minute)",
          url: "https://www.youtube.com/watch?v=lsbWza_1iZw",
        },
      ],
    },
  },
  {
    id: "trl-3",
    mark: "TRL 3",
    title: "Primele dovezi că merge",
    subtitle: "Proba conceptului",
    summary:
      "Am construit aplicația în Unreal Engine și am încercat prototipul cu elevi. Acum refacem laboratorul în browser, ca să ajungă la oricine.",
    status: "current",
    details: {
      question: "Putem face simulări din care înveți cu adevărat, pe un telefon sau pe un calculator obișnuit?",
      did: [
        "2023–2024, aplicația: microscop cu bacterii, tabel periodic, sodiu în apă văzut până la nivel de atomi, proba la flacără, materiale care conduc sau nu curentul.",
        "Am testat prototipul cu elevi, apoi am oferit o versiune pentru Android.",
        "2026, varianta în browser: 6 mini-lecții de circuite, o plantă de fasole pe care o îngrijești și întreceri în doi, cu întrebări.",
      ],
      learned: [
        "Elevii au fost încântați și ne-au întrebat când pot învăța cu aplicația.",
        "Browserul e o poartă de intrare mai simplă: deschizi pagina și începi, fără instalare.",
        "Timpul real e prea lent pentru o lecție: fasolea are nevoie de două săptămâni. Pregătim un laborator în care timpul curge mai repede.",
      ],
      toProve: [
        "Că elevii înțeleg mai bine după ce folosesc laboratorul. Pentru asta avem nevoie de teste cu elevi și profesori.",
      ],
      links: [
        {
          label: "Experiment: sodiu și apă",
          url: "https://www.youtube.com/watch?v=TFW_SKX_suo",
        },
        {
          label: "Același circuit, pe ecran și pe masă",
          url: "https://www.youtube.com/watch?v=DOyFDGgIos0",
        },
        {
          label: "Toate clipurile din aplicație",
          url: "https://www.youtube.com/playlist?list=PLURbUKKPSHjc",
        },
        {
          label: "ColabMe la iLikeIT, Știrile ProTV (martie 2024)",
          url: "https://stirileprotv.ro/stiri/ilikeit/colabme-loboratorul-virtual-pentru-scoli-cum-functioneaza-aplicatia-care-le-permite-elevilor-sa-faca-experimente-online.html",
        },
      ],
    },
  },
  {
    id: "next",
    mark: "→",
    title: "Laboratorul crește",
    subtitle: "Ce urmează",
    summary:
      "Continuăm cu fizica, chimia și biologia și le încercăm împreună cu elevi și profesori. Apoi legăm întrebările din Lumea Online de lecții.",
    status: "planned",
  },
  {
    id: "later",
    mark: "…",
    title: "Din ecran în lumea reală",
    subtitle: "Mai departe",
    summary:
      "Pe termen mai lung, ce înveți în laboratorul virtual continuă pe masa ta, cu componente și dispozitive reale.",
    status: "planned",
  },
];
