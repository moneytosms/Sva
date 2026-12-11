// @ts-check
import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import { unified } from "@astrojs/markdown-remark";
import { rewriteRepoLinks } from "./src/lib/remark-repo-links.mjs";
import cfg from "./site.config.mjs";

export default defineConfig({
  site: cfg.site,
  base: cfg.base,
  trailingSlash: "ignore",
  integrations: [react()],
  devToolbar: {
    enabled: false,
  },
  // Preserve spaces around inline expressions and links under Astro 7.
  compressHTML: true,
  markdown: {
    processor: unified({ remarkPlugins: [rewriteRepoLinks] }),
    shikiConfig: {
      themes: { light: "github-light", dark: "github-dark-dimmed" },
      defaultColor: false,
    },
  },
  vite: {
    optimizeDeps: {
      include: [
        "react",
        "react-dom",
        "react-dom/client",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "motion/react",
        "lucide-react",
        "lenis",
      ],
    },
    server: {
      allowedHosts: true,
    },
  },
});
