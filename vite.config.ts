import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { pageHtml } from "./src/content/pageHtml.ts";
import { SITE_PAGES } from "./src/content/sitePages.ts";

/**
 * Scrie index.html la fiecare adresă publică (/despre → despre.html), cu titlul și descrierea ei,
 * ca GitHub Pages să răspundă cu 200.
 */
function staticPages(): Plugin {
  return {
    name: "static-pages",
    apply: "build",
    enforce: "post",
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        const index = bundle["index.html"];
        if (index?.type !== "asset") this.error("static-pages: lipsește index.html din build");
        const html = String(index.source);
        for (const page of SITE_PAGES) {
          this.emitFile({ type: "asset", fileName: `${page.path.slice(1)}.html`, source: pageHtml(html, page) });
        }
      },
    },
  };
}

// Site de utilizator (danjisan.github.io) → base rămâne "/"
export default defineConfig({
  plugins: [react(), staticPages()],
});
