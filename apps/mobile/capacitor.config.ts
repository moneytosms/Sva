import type { CapacitorConfig } from "@capacitor/cli";

// Bundled files only: never set server.url (breaks offline, not for production).
const config: CapacitorConfig = {
  appId: "in.sva.app",
  appName: "Sva",
  webDir: "www",
  server: { androidScheme: "https" },
};

export default config;
