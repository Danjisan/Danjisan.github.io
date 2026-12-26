import { SUBJECTS, chapterUrl, collectSlugs, type TreeNode } from "./lessonTree.ts";

/**
 * Paginile publice cu adresă fixă. La build, fiecare primește fișierul ei HTML, altfel
 * GitHub Pages le servește prin 404.html, cu codul 404, iar Google le poate ignora.
 */
export const PUBLIC_PAGES = [
  "/despre",
  "/roadmap",
  "/contact",
  "/feedback",
  "/privacy",
  "/cookies",
  "/termeni",
  "/login",
  "/register",
  "/forgot-password",
  "/lectii",
];

/** Paginile de cont, de administrare și de joc: rămân pe 404.html, nu au ce căuta în Google. */
export const PRIVATE_PAGES = [
  "/reset-password",
  "/auth/confirm",
  "/profil",
  "/admin/intrebari",
  "/admin/profesori",
  "/lobby",
  "/joc/:sessionId",
];

function chapterPages(subjectId: string, nodes: TreeNode[], parents: string[] = []): string[] {
  return nodes.flatMap((n) => {
    if (n.kind === "lesson") return [];
    const ids = [...parents, n.id];
    return [chapterUrl(subjectId, ids), ...chapterPages(subjectId, n.children, ids)];
  });
}

/** Toate adresele care primesc fișier la build: paginile fixe, capitolele și lecțiile din arbore. */
export function staticPagePaths(): string[] {
  return [
    ...PUBLIC_PAGES,
    ...SUBJECTS.flatMap((s) => [
      ...chapterPages(s.id, s.children),
      ...[...collectSlugs(s.children)].map((slug) => `/lectii/${slug}`),
    ]),
  ];
}
