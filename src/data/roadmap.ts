import type { RoadmapArtId } from "../components/RoadmapArt";

export type ChapterStatus = "documenting" | "current" | "planned";

/** Fereastra care se deschide la click pe bulină. Secțiunile lipsă nu se afișează. */
export interface ChapterDetails {
  /** „Ce ne-am întrebat” */
  question: string;
  /** „Ce am observat” — principiile de bază, fără nume; referințele stau în `sources` */
  principles?: string[];
  /** Schița cu principiile, deasupra listei lor */
  principlesSketch?: boolean;
  /** Cadre din aplicație (fișiere în public/roadmap-img/; nu „roadmap”, ca să nu se ciocnească cu adresa paginii) */
  images?: { src: string; alt: string; caption: string }[];
  /** „Ce am făcut” */
  did: string[];
  /** „Ce am aflat” */
  learned?: string[];
  /** „Ce mai avem de dovedit” */
  toProve?: string[];
  /** „Vezi și” — articole, clipuri; se deschid în tab nou */
  links?: { label: string; url: string }[];
  /** „Surse” — cărți și studii, cu scris mic, la final */
  sources?: { label: string; url: string }[];
}

export interface RoadmapChapter {
  id: string;
  /** Nivelul, ex. "TRL 1"; apare lângă subtitlu. Lipsește la capitolele care urmează. */
  level?: string;
  /** Desenul din bulină (vezi components/RoadmapArt.tsx) */
  art: RoadmapArtId;
  title: string;
  /** Numele nivelului, pe înțelesul tuturor */
  subtitle?: string;
  /** Rezumatul de pe drum: 1–2 fraze */
  summary: string;
  status: ChapterStatus;
  details?: ChapterDetails;
}

/**
 * Povestea ColabMe, pe capitole, în ordinea de pe drum.
 * Adaugă / editează intrări aici — pagina se actualizează automat.
 */
export const ROADMAP_CHAPTERS: RoadmapChapter[] = [
  {
    id: "trl-1",
    level: "TRL 1",
    art: "notebook",
    title: "De la ce am plecat",
    subtitle: "Principiile de bază",
    summary:
      "La școală ni se dicta lecția din manual și nu puteam încerca nimic cu mâinile noastre. Am vrut un laborator în care ai voie să strici.",
    status: "documenting",
    details: {
      question: "Cum ar arăta învățarea dacă ai putea încerca orice, fără ca o greșeală să coste?",
      principlesSketch: true,
      principles: [
        "Înveți din ce faci, dacă legi ce ai făcut de ce s-a întâmplat. Apoi încerci din nou, altfel.",
        "Înveți și privindu-i pe alții, iar fiecare reușită îți dă încredere că poți mai mult.",
        "Curiozitatea trebuie ținută vie: ții minte mai bine ce te face curios.",
        "Simularea îți arată ce nu se vede, cum sunt electronii, și se completează cu experimentul real.",
        "Ai nevoie și de ghidaj, nu doar de libertatea de a încerca.",
      ],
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
        {
          label: "Neil deGrasse Tyson despre curiozitate: interviu din 2019 (în engleză)",
          url: "https://tim.blog/2019/10/15/neil-degrasse-tyson-transcript/",
        },
      ],
      sources: [
        {
          label: "Învățarea prin practică: John Dewey, 1916",
          url: "https://www.gutenberg.org/ebooks/852",
        },
        {
          label: "Ciclul învățării din experiență: David Kolb, 1984",
          url: "https://www.simplypsychology.org/learning-kolb.html",
        },
        {
          label: "Laboratoare reale și virtuale: de Jong, Linn și Zacharia, 2013",
          url: "https://doi.org/10.1126/science.1230579",
        },
        {
          label: "Ghidajul în învățarea prin explorare: Lazonder și Harmsen, 2016",
          url: "https://doi.org/10.3102/0034654315627366",
        },
        {
          label: "Curiozitate și memorie: Gruber, Gelman și Ranganath, 2014",
          url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC4252494/",
        },
        {
          label: "Încrederea în propriile puteri: Albert Bandura, 1977",
          url: "https://doi.org/10.1037/0033-295X.84.2.191",
        },
      ],
    },
  },
  {
    id: "trl-2",
    level: "TRL 2",
    art: "sketch",
    title: "Ideea prinde formă",
    subtitle: "Conceptul",
    summary:
      "Am gândit un laborator pe telefon și pe calculator, în care lecțiile devin joc, iar în loc de teme primești provocări.",
    status: "documenting",
    details: {
      question: "Cum transformi programa de științe într-un joc din care chiar înveți?",
      images: [
        {
          src: "/roadmap-img/trl2-racheta.webp",
          alt: "Ecran din aplicație: o rachetă deasupra Pământului și mesajul „Hai să mergem pe Marte!”",
          caption: "Aici începe povestea din aplicație",
        },
      ],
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
    level: "TRL 3",
    art: "led",
    title: "Primele dovezi că merge",
    subtitle: "Proba conceptului",
    summary:
      "Am construit aplicația în Unreal Engine și am încercat prototipul cu elevi. Acum refacem laboratorul în browser, ca să ajungă la oricine.",
    status: "current",
    details: {
      question: "Putem face simulări din care înveți cu adevărat, pe un telefon sau pe un calculator obișnuit?",
      images: [
        {
          src: "/roadmap-img/trl3-microscop.webp",
          alt: "Microscopul din aplicație: bacterii sferice înșirate, cu butoane pentru mărire și claritate",
          caption: "Bacterii la microscop",
        },
        {
          src: "/roadmap-img/trl3-flacara.webp",
          alt: "Proba la flacără din aplicație: flacăra se colorează, iar tabelul elementelor se completează",
          caption: "Proba la flacără",
        },
        {
          src: "/roadmap-img/trl3-sodiu-apa-ar.webp",
          alt: "Reacția dintre sodiu și apă în realitate augmentată: abur și flăcări deasupra paharului, iar soluția e roz",
          caption: "Sodiu în apă, în realitate augmentată",
        },
        {
          src: "/roadmap-img/trl3-sodiu-apa-atomi.webp",
          alt: "Reacția dintre sodiu și apă desenată cu atomi: hidroxid de sodiu și hidrogen",
          caption: "Aceeași reacție, la nivel de atomi",
        },
        {
          src: "/roadmap-img/trl3-circuit-colabme.webp",
          alt: "Circuit în aplicația ColabMe: o baterie, un potențiometru și un LED aprins; electronii se văd pe fire",
          caption: "Circuitul în ColabMe",
        },
        {
          src: "/roadmap-img/trl3-circuit-real.webp",
          alt: "Același fel de circuit, pe masă: două baterii, un potențiometru și un LED roșu aprins",
          caption: "Circuitul în realitate",
        },
      ],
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
    art: "flask",
    title: "Laboratorul crește",
    subtitle: "Ce urmează",
    summary:
      "Continuăm cu fizica, chimia și biologia și le încercăm împreună cu elevi și profesori. Apoi legăm întrebările din Lumea Online de lecții.",
    status: "planned",
  },
  {
    id: "later",
    art: "real",
    title: "Din ecran în lumea reală",
    subtitle: "Mai departe",
    summary:
      "Pe termen mai lung, ce înveți în laboratorul virtual continuă pe masa ta, cu componente și dispozitive reale.",
    status: "planned",
  },
];
