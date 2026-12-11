// Run against `npm run build` + `npm run preview`, including the Pages base path.
// Checks what breaks silently: overflow at 4 viewports (including scaled laptop 1280x720),
// both themes, interactive components, no-JS, reduced motion, console errors, and placeholders.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import cfg from "../site.config.mjs";

const url = process.env.SITE_URL ?? `http://127.0.0.1:4321${cfg.base}/`;
const origin = new URL(url).origin;
const output = path.resolve(process.env.QA_OUTPUT_DIR ?? "test-results/site");
await mkdir(output, { recursive: true });
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
  ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
const browser = await chromium.launch({ executablePath, headless: true });

const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
let runs = 0;
const extraRoutes = readdirSync("dist", { recursive: true })
  .map((f) => f.replaceAll("\\", "/"))
  .filter((f) => f.endsWith("/index.html") && !/^(_astro)\//.test(f))
  .map((f) => f.slice(0, -"index.html".length));

const VIEWPORTS = [
  { width: 375, height: 812 },
  { width: 768, height: 1024 },
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
];

try {
  for (const vp of VIEWPORTS) {
    for (const colorScheme of ["light", "dark"]) {
      const label = `${vp.width}-${colorScheme}`;
      const context = await browser.newContext({ viewport: vp, colorScheme });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      assert.equal((await page.goto(url)).status(), 200);
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await page.getByText("Screenshot pending").count(), 0, `${label}: placeholder screenshot`);

      for (const id of await page.locator(".chapter").evaluateAll((els) => els.map((e) => e.id))) {
        await page.locator(`#${id}`).scrollIntoViewIfNeeded();
        await page.waitForTimeout(90);
        assert.equal(await overflow(page), false, `${label}/${id}: horizontal overflow`);
      }

      // Exercise all interactive widgets.
      await page.getByRole("tab", { name: "2. Check" }).click();
      await page.getByText("Waiting for your check").waitFor();
      await page.getByRole("tab", { name: "മലയാളം" }).click();
      await page.getByText("ഭക്ഷണത്തിന് ശേഷം").waitFor();
      await page.getByRole("button", { name: "Mark taken" }).click();
      await page.getByRole("button", { name: "Reported taken" }).waitFor();
      await page.getByRole("tab", { name: "BP" }).click();
      await page.getByText("mmHg").waitFor();
      await page.getByRole("tab", { name: "iPhone" }).click();
      await page.getByText("Add Sva to your iPhone Home Screen in three taps.").waitFor();

      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      await page.waitForTimeout(120);
      await page.screenshot({ path: path.join(output, `${label}.png`), fullPage: true });
      if (vp.width === 1280 || vp.width === 1440) {
        await page.screenshot({ path: path.join(output, `${label}-hero.png`) });
      }

      for (const route of extraRoutes) {
        assert.equal((await page.goto(`${origin}${cfg.base}/${route}`)).status(), 200, `${label}/${route}: status`);
        assert.ok(await page.locator("h1").first().isVisible(), `${label}/${route}: h1 hidden`);
        assert.equal(await overflow(page), false, `${label}/${route}: horizontal overflow`);
      }
      assert.deepEqual(errors, [], `${label}: browser exceptions`);
      await context.close();
      runs++;
    }
  }
  for (const mode of ["no-js", "reduced-motion"]) {
    const context = await browser.newContext({ viewport: { width: 375, height: 812 }, javaScriptEnabled: mode !== "no-js", reducedMotion: "reduce" });
    const page = await context.newPage();
    await page.goto(url);
    assert.ok(await page.locator("h1").isVisible(), `${mode}: hero hidden`);
    assert.equal(await overflow(page), false, `${mode}: horizontal overflow`);
    await context.close();
    runs++;
  }
  console.log(`Site smoke passed: ${runs} runs (4 viewports x 2 themes, interactive demos, no-js, reduced-motion).`);
} finally {
  await browser.close();
}
