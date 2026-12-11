// @ts-check
import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import cfg from "./site.config.mjs";

export default defineConfig({
  site: cfg.site,
  base: cfg.base,
  trailingSlash: "ignore",
  integrations: [react()],
  devToolbar: {
    enabled: false,
  },
  compressHTML: true,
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
