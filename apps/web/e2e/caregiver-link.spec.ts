import { expect, test, type Page } from "@playwright/test";
import { collectCircleErrors } from "./helpers/circle-errors";
import { countCodes, latestCode } from "./helpers/otp";
import { enableConnected } from "./helpers/processing";

// Real email-OTP sign-in: the code comes from the dev mailer's server log, no auth backdoor.
async function signIn(page: Page, email: string) {
  await enableConnected(page);
  await page.goto("/account");
  const seen = await countCodes(email);
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Send code" }).click();
  const code = page.getByLabel("6-digit code");
  await expect(code).toBeVisible();
  await code.fill(await latestCode(email, seen));
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByLabel("6-digit code")).toBeHidden();
}

async function openSampleProfiles(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Skip, try the demo" }).click();
  await expect(page.getByRole("dialog", { name: "Welcome to Sva" })).toBeHidden();
}

// Sample profile ids are fixed and the server refuses to register an erased subject again, so a
// stack that already holds Meera's circle from an earlier run skips the consent step.
async function startSharingIfNeeded(page: Page) {
  await page.goto("/circle");
  const invite = page.getByRole("button", { name: "Invite someone", exact: true });
  const consent = page.getByRole("checkbox", { name: /Sharing sends the things I choose/ });
  await expect(invite.or(consent)).toBeVisible();
  if (await consent.isVisible()) {
    await consent.check();
    await page.getByRole("button", { name: "Start sharing" }).click();
  }
  await expect(invite).toBeVisible();
}

test("Meera invites Arjun, Arjun joins from the link, Meera removes access", async ({ browser }) => {
  // Two contexts keep separate storage, as two phones would.
  const meeraCtx = await browser.newContext();
  const arjunCtx = await browser.newContext();
  const meera = await meeraCtx.newPage();
  const arjun = await arjunCtx.newPage();
  const errors = [collectCircleErrors(meera), collectCircleErrors(arjun)];

  await openSampleProfiles(meera);
  await openSampleProfiles(arjun);
  await signIn(meera, "meera@example.test");
  await signIn(arjun, "arjun@example.test");

  // Meera consents (first run), then creates an invite.
  await startSharingIfNeeded(meera);
  await meera.getByRole("button", { name: "Invite someone", exact: true }).click();
  await meera.getByRole("button", { name: "Create invite code" }).click();
  // The sheet shows the code and a Share menu, not the raw link; tests/circle-invite.test.ts covers the link's fragment-only shape.
  const code = (await meera.getByRole("img", { name: /^\d( \d){5}$/ }).textContent())?.trim() ?? "";
  expect(code).toMatch(/^\d{6}$/);

  // Arjun opens the link; the code arrives in the fragment, never the query.
  await arjun.goto(`/join#code=${code}`);
  await expect(arjun.getByLabel("6-digit code")).toHaveValue(code);
  await arjun.getByRole("button", { name: "Join", exact: true }).click();
  await expect(arjun.getByRole("status")).toContainText("You joined");

  // Meera sees the new person, then removes access.
  await meera.goto("/circle");
  await expect(meera.getByRole("button", { name: /^Change what .* can see$/ })).toHaveCount(1);
  await meera.getByRole("button", { name: "Remove access" }).click();
  await meera.getByRole("button", { name: "Yes, remove" }).click();
  // A removed link from an earlier run keeps the heading on screen, so wait for this removal's notice.
  await expect(meera.getByText(/was removed\./)).toBeVisible();
  await meera.reload();
  await expect(meera.getByRole("heading", { name: "Removed" })).toBeVisible();
  await expect(meera.getByRole("button", { name: "Remove access" })).toHaveCount(0);

  expect((await Promise.all(errors.map((report) => report()))).flat()).toEqual([]);
  await meeraCtx.close();
  await arjunCtx.close();
});
