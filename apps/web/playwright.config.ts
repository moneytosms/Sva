import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  timeout: 45_000,
  retries: process.env.CI ? 1 : 0,
  // Specs share one server and database; each uses its own browser contexts.
  workers: 1,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "https://localhost",
    // Caddy serves its internal CA locally.
    ignoreHTTPSErrors: true,
    // Chromium refuses service-worker scripts from an untrusted CA and logs a console error.
    serviceWorkers: "block",
    viewport: { width: 360, height: 800 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
});
