import type { WorldIconId } from "../pages/lessons/world/WorldIcon";

/**
 * Structura Lumii Lecțiilor: materie → capitole → (subcapitole) → lecții.
 * Lecțiile se leagă prin `slug` de tabelul `lessons` din Supabase.
 * Lecțiile publicate care nu apar aici se afișează direct în materia lor (după `category`).
 */

export interface LessonLeaf {
  kind: "lesson";
  slug: string;
  /** Iconița pătratului; lipsă → glifa template-ului */
  icon?: WorldIconId;
  /** Înlocuiesc titlul și descrierea din Supabase */
  title?: string;
  description?: string;
}

export interface ChapterNode {
  kind: "chapter";
  /** Folosit în URL: /lectii/capitol/<materie>/<id>/... */
  id: string;
  title: string;
  description: string;
  icon: WorldIconId;
  children: TreeNode[];
}

export type TreeNode = ChapterNode | LessonLeaf;

export interface Subject {
  id: string;
  title: string;
  /** Valoarea `category` din tabelul `lessons` */
  category: string;
  children: TreeNode[];
}

export const SUBJECTS: Subject[] = [
  {
    id: "biologie",
    title: "Biologie",
    category: "Biologie",
    children: [
      {
        kind: "chapter",
        id: "microorganisme",
        title: "Microorganisme",
        description: "Lumea vie pe care n-o vezi cu ochiul liber: bacterii, forme și cum le recunoști.",
        icon: "microbe",
        children: [{ kind: "lesson", slug: "bacterii-morfologie", icon: "microbe" }],
      },
      {
        kind: "chapter",
        id: "plante",
        title: "Plante",
        description: "Cum crește o plantă și de ce are nevoie: lumină, apă, sol și răbdare.",
        icon: "plant",
        children: [
          {
            kind: "lesson",
            slug: "planta-tamagotchi",
            icon: "sprout",
            title: "Fasolea",
            description:
              "Crești o plantă de fasole de la sămânță la păstăi: mini-lecții despre lumină, apă și sol, un laborator cu timp accelerat și microscop.",
          },
        ],
      },
    ],
  },
  {
    id: "fizica",
    title: "Fizică",
    category: "Fizică",
    children: [
      {
        kind: "chapter",
        id: "electricitate",
        title: "Electricitate",
        description: "Baterii, fire, becuri și LED-uri: construiește circuite și vezi cum circulă curentul.",
        icon: "bolt",
        children: [
          { kind: "lesson", slug: "primul-circuit", icon: "bulb" },
        ],
      },
      {
        kind: "chapter",
        id: "masa-densitatea",
        title: "Masă și densitate",
        description: "Cântărești, măsori volume cu apă și afli din ce e făcut un corp.",
        icon: "cylinder",
        children: [
          {
            kind: "lesson",
            slug: "densitatea",
            icon: "cylinder",
            title: "Din ce metal e fiecare corp?",
            description: "Cântărești trei corpuri vopsite la fel, le scufunzi în apă ca să le afli volumul, apoi găsești metalul fiecăruia după densitate.",
          },
        ],
      },
      {
        kind: "chapter",
        id: "forte",
        title: "Forțe",
        description: "Mase, greutăți și resorturi: măsori, notezi în tabel și cauți regula pe grafic.",
        icon: "spring",
        children: [
          {
            kind: "lesson",
            slug: "resortul",
            icon: "spring",
            title: "Cât cântărește pachetul?",
            description: "Agăți mase de un resort, citești rigla prin lupă și faci graficul, apoi afli cât cântărește un pachet, fără cântar.",
          },
          {
            kind: "lesson",
            slug: "dinamometrul",
            icon: "dynamometer",
            title: "Construiește un dinamometru",
            description: "Pui numere pe un resort care nu are niciunul, apoi cântărești un corp cu instrumentul făcut de tine.",
          },
          {
            kind: "lesson",
            slug: "masa-si-greutatea",
            icon: "scales",
            title: "Masă și greutate",
            description: "Pui același corp pe balanță și pe dinamometru, pe Pământ, pe Lună și pe Marte, și afli ce se schimbă și ce rămâne la fel.",
          },
          {
            kind: "lesson",
            slug: "frecarea",
            icon: "friction",
            title: "Frecarea",
            description: "Tragi același corp pe lemn, gheață și cauciuc și afli ce schimbă frecarea și ce nu.",
          },
        ],
      },
    ],
  },
  {
    id: "chimie",
    title: "Chimie",
    category: "Chimie",
    children: [
      {
        kind: "chapter",
        id: "reactii-chimice",
        title: "Reacții chimice",
        description: "Amestecă substanțe și observă ce se transformă: bule, gaze, culori.",
        icon: "flask",
        children: [
          {
            kind: "lesson",
            slug: "reactii-chimice-simple",
            icon: "molecule",
            title: "Sodiu și apă",
            description: "Pui o bucată de sodiu în apă, vezi când arde și când explodează, apoi derulezi reacția atom cu atom.",
          },
        ],
      },
    ],
  },
];

export interface Experience {
  slug: string;
  title: string;
  /** Un rând scurt, sub titlu */
  tagline: string;
  /** Imaginea de pe buton (2:1), din public/experiences */
  preview: string;
}

/**
 * Butoanele directe de sus, din Lumea Lecțiilor: doar experiențele care chiar se pot încerca,
 * nu și lecțiile care au deocamdată un ecran „în pregătire”.
 */
export const EXPERIENCES: Experience[] = [
  {
    slug: "planta-tamagotchi",
    title: "Fasolea",
    tagline: "Crește o plantă, de la sămânță la păstăi",
    preview: "/experiences/fasolea.webp",
  },
  {
    slug: "primul-circuit",
    title: "Primul circuit",
    tagline: "Aprinde un LED fără să-l arzi",
    preview: "/experiences/primul-circuit.webp",
  },
  {
    slug: "reactii-chimice-simple",
    title: "Sodiu și apă",
    tagline: "Vezi de ce arde și explodează, până la atomi",
    preview: "/experiences/sodiu.webp",
  },
  {
    slug: "resortul",
    title: "Cât cântărește pachetul?",
    tagline: "Află fără cântar, doar cu un resort",
    preview: "/experiences/resort.webp",
  },
  {
    slug: "densitatea",
    title: "Din ce metal e fiecare corp?",
    tagline: "Trei corpuri la fel, un cântar și un cilindru cu apă",
    preview: "/experiences/densitate.webp",
  },
  {
    slug: "masa-si-greutatea",
    title: "Masă și greutate",
    tagline: "Același corp, pe Pământ, pe Lună și pe Marte",
    preview: "/experiences/greutate.webp",
  },
  {
    slug: "dinamometrul",
    title: "Construiește un dinamometru",
    tagline: "Dintr-un resort fără numere, un instrument",
    preview: "/experiences/dinamometru.webp",
  },
  {
    slug: "frecarea",
    title: "Frecarea",
    tagline: "Același corp, pe lemn, pe gheață și pe cauciuc",
    preview: "/experiences/frecare.webp",
  },
];

/** Lecția din Supabase, cu titlul și descrierea din arbore acolo unde există. */
export function withTreeTexts<T extends { slug: string; title: string; description: string | null }>(lesson: T): T {
  const leaf = findLeaf(SUBJECTS.flatMap((s) => s.children), lesson.slug);
  return {
    ...lesson,
    title: leaf?.title ?? lesson.title,
    description: leaf?.description ?? lesson.description,
  };
}

function findLeaf(nodes: TreeNode[], slug: string): LessonLeaf | undefined {
  for (const n of nodes) {
    if (n.kind === "lesson") {
      if (n.slug === slug) return n;
    } else {
      const inner = findLeaf(n.children, slug);
      if (inner) return inner;
    }
  }
  return undefined;
}

export function findSubject(id: string | null | undefined): Subject | undefined {
  return SUBJECTS.find((s) => s.id === id);
}

/** Găsește lanțul de capitole pentru `ids` (ex. ["electricitate"]); null dacă un id lipsește. */
export function resolveChapterPath(subject: Subject, ids: string[]): ChapterNode[] | null {
  const path: ChapterNode[] = [];
  let level: TreeNode[] = subject.children;
  for (const id of ids) {
    const next = level.find((n): n is ChapterNode => n.kind === "chapter" && n.id === id);
    if (!next) return null;
    path.push(next);
    level = next.children;
  }
  return path;
}

/** Toate slug-urile din arbore (pentru a găsi lecțiile neîncadrate). */
export function collectSlugs(nodes: TreeNode[], out: Set<string> = new Set()): Set<string> {
  for (const n of nodes) {
    if (n.kind === "lesson") out.add(n.slug);
    else collectSlugs(n.children, out);
  }
  return out;
}

/** Pagina principală a Lumii Lecțiilor. Aici duce orice ieșire dintr-o lecție, nu în capitol. */
export const LESSONS_WORLD_URL = "/lectii";

/** Toate experiențele și toate materiile, pe o pagină */
export const ALL_LESSONS_URL = "/lectii?vreau=toate";

/** „Exerciții de fizică”, din prima intrare: se alege unul dintre ele. */
export const PHYSICS_EXERCISES_URL = "/lectii?vreau=fizica";
export const PHYSICS_EXERCISES = ["resortul", "densitatea", "masa-si-greutatea", "dinamometrul", "frecarea"];

export interface StartPick {
  title: string;
  tagline: string;
  preview: string;
  to: string;
  /** Apare doar dacă măcar una dintre lecții e publicată */
  slugs: string[];
}

/** „Ce ai chef să faci?”: puține, ca să fie ușor de ales. */
export const START_PICKS: StartPick[] = [
  {
    title: "Exerciții de fizică",
    tagline: "Măsori, cântărești și găsești regula",
    preview: "/experiences/resort.webp",
    to: PHYSICS_EXERCISES_URL,
    slugs: PHYSICS_EXERCISES,
  },
  {
    title: "Să aprind ceva",
    tagline: "Un LED, o baterie și câteva fire",
    preview: "/experiences/primul-circuit.webp",
    to: "/lectii/primul-circuit",
    slugs: ["primul-circuit"],
  },
  {
    title: "Să văd o explozie",
    tagline: "Sodiu în apă, până la atomi",
    preview: "/experiences/sodiu.webp",
    to: "/lectii/reactii-chimice-simple",
    slugs: ["reactii-chimice-simple"],
  },
  {
    title: "Să cresc ceva viu",
    tagline: "O fasole, de la sămânță la păstăi",
    preview: "/experiences/fasolea.webp",
    to: "/lectii/planta-tamagotchi",
    slugs: ["planta-tamagotchi"],
  },
];

export function subjectUrl(subjectId: string): string {
  return `/lectii?m=${subjectId}`;
}

export function chapterUrl(subjectId: string, chapterIds: string[]): string {
  return `/lectii/capitol/${[subjectId, ...chapterIds].join("/")}`;
}
