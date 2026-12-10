import type { CapacitorConfig } from "@capacitor/cli";

// Bundled files only: never set server.url (breaks offline, not for production).
const config: CapacitorConfig = {
  appId: "in.sva.app",
  appName: "Sva",
  webDir: "www",
  server: { androidScheme: "https" },
  plugins: {
    LocalNotifications: { smallIcon: "ic_stat_sva", iconColor: "#2E4A67" },
    // The app is light only: keep status bar icons dark even when the phone is in dark mode.
    SystemBars: { style: "LIGHT" },
  },
};

export default config;
