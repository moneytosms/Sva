import { expect, test, type Page } from "@playwright/test";
import { collectCircleErrors, waitForFreshOwnerSync } from "./helpers/circle-errors";
import { countCodes, latestCode } from "./helpers/otp";
import { enableConnected } from "./helpers/processing";

// Synthetic people only. Each run uses fresh addresses so earlier runs on the same stack never
// pre-register a subject.
const RUN = Date.now().toString(36);
const OWNER = `owner-${RUN}@example.test`;
const CARER = `carer-${RUN}@example.test`;

// Hand-made profile through the guided first run, not the demo profiles.
async function createOwnProfile(page: Page, name: string) {
  await page.goto("/");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  // Saving the profile is asynchronous. Wait for the next step rather than sampling the previous one again.
  await page.getByRole("button", { name: "I will type instead", exact: true }).click();
  await page.getByRole("button", { name: "Go to Today", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Welcome to Sva" })).toBeHidden();
}

async function signInOnAccountPage(page: Page, email: string) {
  const seen = await countCodes(email);
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Send code" }).click();
  const code = page.getByLabel("6-digit code");
  await expect(code).toBeVisible();
  await code.fill(await latestCode(email, seen));
  await Promise.all([
    email === OWNER ? waitForFreshOwnerSync(page) : undefined,
    page.getByRole("button", { name: "Sign in", exact: true }).click(),
  ]);
  // The join screen has its own 6-digit field, so wait for the sign-in one only.
  await expect(page.locator('input[name="otp"]')).toBeHidden();
}

async function startSharing(page: Page) {
  const invite = page.getByRole("button", { name: "Invite someone", exact: true });
  const consent = page.getByRole("checkbox", { name: /Sharing sends the things I choose/ });
  // No leave-and-return: the first load must settle on its own.
  await expect(invite.or(consent)).toBeVisible({ timeout: 10_000 });
  if (await consent.isVisible()) {
    await consent.check();
    await page.getByRole("button", { name: "Start sharing" }).click();
  }
  await expect(invite).toBeVisible();
}

async function createInviteCode(page: Page): Promise<string> {
  await page.getByRole("button", { name: "Invite someone", exact: true }).click();
  await page.getByRole("button", { name: "Create invite code" }).click();
  const code = (await page.getByRole("img", { name: /^\d( \d){5}$/ }).textContent())?.trim() ?? "";
  expect(code).toMatch(/^\d{6}$/);
  return code;
}

test("own profile and a dependant: share, invite, join signed out, see, remove, stop", async ({ browser }) => {
  const ownerCtx = await browser.newContext();
  const carerCtx = await browser.newContext();
  const owner = await ownerCtx.newPage();
  const carer = await carerCtx.newPage();
  const errors = [collectCircleErrors(owner), collectCircleErrors(carer)];
  // E2E_LATENCY_MS slows every request, like a phone far from the server, to widen race windows.
  const latency = Number(process.env.E2E_LATENCY_MS ?? 0);
  if (latency > 0) {
    for (const p of [owner, carer]) {
      const cdp = await p.context().newCDPSession(p);
      await cdp.send("Network.emulateNetworkConditions", { offline: false, latency, downloadThroughput: -1, uploadThroughput: -1 });
    }
  }

  await test.step("owner makes a profile by hand and signs in", async () => {
    await createOwnProfile(owner, "Asha Sample");
    await enableConnected(owner);
    await owner.goto("/account");
    await signInOnAccountPage(owner, OWNER);
  });

  let code = "";
  await test.step("owner opens /circle directly, registers and gets a code", async () => {
    await owner.goto("/circle");
    await startSharing(owner);
    code = await createInviteCode(owner);
    await owner.keyboard.press("Escape");
  });

  await test.step("one Add makes one dependant, with its own consent step", async () => {
    await owner.goto("/circle");
    await owner.getByRole("button", { name: "Add someone you look after" }).click();
    await owner.getByLabel("Name", { exact: true }).fill("Ravi Sample");
    await owner.getByLabel("Relationship").fill("Father");
    await owner.getByRole("button", { name: "Add", exact: true }).click();
    // The owner's screen stays up until the new dependant is active.
    await expect(owner.getByRole("button", { name: "Profile and settings, Ravi Sample" })).toBeVisible();
    await startSharing(owner);
    await owner.goto("/");
    await expect(owner.getByRole("button", { name: /^Ravi Sample/ })).toHaveCount(1);
    await owner.reload();
    await expect(owner.getByRole("button", { name: /^Ravi Sample/ })).toHaveCount(1);
  });

  await test.step("caregiver opens the link signed out, signs in, and joins", async () => {
    await createOwnProfile(carer, "Arun Sample");
    await enableConnected(carer);
    await carer.goto(`/join#code=${code}`);
    await carer.getByRole("link", { name: "Sign in" }).click();
    await signInOnAccountPage(carer, CARER);
    await expect(carer.getByLabel("6-digit code")).toHaveValue(code);
    await carer.getByRole("button", { name: "Join", exact: true }).click();
    await expect(carer.getByRole("status")).toContainText("You joined");
  });

  await test.step("caregiver sees the owner on Today", async () => {
    await carer.goto("/");
    await expect(carer.getByRole("link", { name: /Asha Sample/ }).or(carer.getByRole("button", { name: /Asha Sample/ }))).toBeVisible({ timeout: 15_000 });
  });

  await test.step("owner removes access, then stops sharing", async () => {
    await owner.goto("/");
    await owner.getByRole("button", { name: /^Asha Sample/ }).click();
    await expect(owner.getByRole("button", { name: "Profile and settings, Asha Sample" })).toBeVisible();
    await owner.goto("/circle");
    await expect(owner.getByRole("button", { name: "Remove access" })).toHaveCount(1);
    await owner.getByRole("button", { name: "Remove access" }).click();
    await owner.getByRole("button", { name: "Yes, remove" }).click();
    await expect(owner.getByText(/was removed\./)).toBeVisible();
    await owner.getByRole("button", { name: "Stop sharing" }).click();
    await owner.getByRole("button", { name: /^(Yes, stop|Stop sharing)/ }).last().click();
    await expect(owner.getByRole("checkbox", { name: /Sharing sends the things I choose/ })).toBeVisible();
  });

  await test.step("caregiver no longer sees the owner", async () => {
    await carer.goto("/");
    await carer.reload();
    await expect(carer.getByText("Asha Sample")).toHaveCount(0, { timeout: 15_000 });
  });

  expect((await Promise.all(errors.map((report) => report()))).flat()).toEqual([]);
  await ownerCtx.close();
  await carerCtx.close();
});
