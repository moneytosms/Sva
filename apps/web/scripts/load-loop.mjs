// Loads a fresh profile many times and fails if any load never gets past the skeleton.
// Usage: node scripts/load-loop.mjs <url> [runs]
import { chromium } from "@playwright/test";

const url = process.argv[2] ?? "http://localhost:4173/";
const runs = Number(process.argv[3] ?? 20);
const browser = await chromium.launch();
let stuck = 0;
for (let i = 0; i < runs; i++) {
  const context = await browser.newContext({ ignoreHTTPSErrors: true, serviceWorkers: "block" });
  const page = await context.newPage();
  const failed = [];
  page.on("requestfailed", (r) => failed.push(`${r.failure()?.errorText} ${r.url()}`));
  await page.goto(url);
  try {
    await page.getByRole("button", { name: "Skip, try the demo" }).waitFor({ timeout: 8000 });
  } catch {
    stuck++;
    process.stdout.write(`run ${i} stuck; failed requests:\n  ${failed.join("\n  ") || "none"}` + "\n");
  }
  await context.close();
}
await browser.close();
process.stdout.write(`stuck ${stuck}/${runs}` + "\n");
process.exit(stuck ? 1 : 0);
