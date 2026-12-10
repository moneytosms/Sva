import { expect, test, type Page } from "@playwright/test";
import { collectErrors } from "./helpers/errors";
import { countCodes, latestCode } from "./helpers/otp";

// Real email-OTP sign-in: the code comes from the dev mailer's server log, no auth backdoor.
async function signIn(page: Page, email: string) {
  await page.goto("/account");
  const seen = await countCodes(email);
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("6-digit code").fill(await latestCode(email, seen));
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByLabel("6-digit code")).toBeHidden();
}

async function openSampleProfiles(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: /Meet the sample profiles/ }).click();
  await expect(page.getByRole("heading", { name: "Your health, in your words." })).toBeHidden();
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
  const errors = [...collectErrors(meera), ...collectErrors(arjun)];

  await openSampleProfiles(meera);
  await openSampleProfiles(arjun);
  await signIn(meera, "meera@example.test");
  await signIn(arjun, "arjun@example.test");

  // Meera consents (first run), then creates an invite.
  await startSharingIfNeeded(meera);
  await meera.getByRole("button", { name: "Invite someone", exact: true }).click();
  await meera.getByRole("button", { name: "Create invite code" }).click();
  const link = await meera.getByRole("textbox", { name: "Invite link" }).inputValue();
  const url = new URL(link);
  expect(url.pathname).toMatch(/\/join\/?$/);
  expect(url.search).toBe("");
  expect(url.hash).toMatch(/^#code=\d{6}$/);

  // Arjun opens the link; the code arrives in the fragment, never the query.
  await arjun.goto(`/join${url.hash}`);
  await expect(arjun.getByLabel("6-digit code")).toHaveValue(url.hash.slice("#code=".length));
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

  expect(errors).toEqual([]);
  await meeraCtx.close();
  await arjunCtx.close();
});
