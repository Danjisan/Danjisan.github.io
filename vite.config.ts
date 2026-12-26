import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { staticPagePaths } from "./src/content/sitePages.ts";

/** Copiază index.html la fiecare adresă publică (/despre → despre.html), ca GitHub Pages să răspundă cu 200. */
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
        for (const path of staticPagePaths()) {
          this.emitFile({ type: "asset", fileName: `${path.slice(1)}.html`, source: index.source });
        }
      },
    },
  };
}

// Site de utilizator (danjisan.github.io) → base rămâne "/"
export default defineConfig({
  plugins: [react(), staticPages()],
});
