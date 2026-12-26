import { documentTitle, type SitePage } from "./sitePages.ts";

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function replaceOnce(html: string, pattern: RegExp, value: string): string {
  if (!pattern.test(html)) throw new Error(`index.html nu conține ${pattern}`);
  return html.replace(pattern, () => value);
}

/** index.html cu titlul și descrierea paginii. */
export function pageHtml(indexHtml: string, page: SitePage): string {
  const titled = replaceOnce(indexHtml, /<title>[^<]*<\/title>/, `<title>${escapeHtml(documentTitle(page.path))}</title>`);
  return replaceOnce(
    titled,
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
    `<meta name="description" content="${escapeHtml(page.description)}" />`,
  );
}
