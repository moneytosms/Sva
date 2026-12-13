import { expect, test, type Locator } from "@playwright/test";

async function expectActionToFit(action: Locator) {
  await expect(action).toBeVisible();
  const fit = await action.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const parent = element.parentElement!.getBoundingClientRect();
    const label = element.querySelector("span");
    return {
      inside: box.left >= parent.left - 1 && box.right <= parent.right + 1,
      contentFits: element.scrollWidth <= element.clientWidth + 1,
      labelFits: !label || label.scrollWidth <= label.clientWidth + 1,
    };
  });
  expect(fit).toEqual({ inside: true, contentFits: true, labelFits: true });
}

test("Malayalam consultation and Ayu actions fit and open", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await page.getByRole("radio", { name: "മലയാളം" }).check();
  const next = page.getByRole("button", { name: "അടുത്തത്", exact: true });
  await next.click();
  await page.getByRole("textbox", { name: "പേര്", exact: true }).fill("Malayalam QA");
  await next.click();
  await page.getByRole("button", { name: "ഒഴിവാക്കുക", exact: true }).click();

  const record = page.getByRole("link", { name: "കൺസൾട്ടേഷൻ തുടങ്ങുക", exact: true });
  const ayuName = "Ayu-വിനോട് സംസാരിക്കുക";
  for (const width of [320, 360, 600, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    // The header pill and the bottom mic share a name; the pill comes first.
    const ayu = page.getByRole("button", { name: ayuName, exact: true }).first();
    const actions = width === 1280
      ? [record, ayu, page.locator(".side-actions").getByRole("link")]
      : [record, ayu];
    for (const action of actions) {
      await expectActionToFit(action);
      // Scale these labels independently of viewport size and check that the control can grow.
      const priorStyle = await action.evaluate((element) => {
        const before = element.getAttribute("style");
        element.style.fontSize = `${2 * parseFloat(getComputedStyle(element).fontSize)}px`;
        return before;
      });
      await expectActionToFit(action);
      await action.evaluate((element, before) => {
        if (before === null) element.removeAttribute("style");
        else element.setAttribute("style", before);
      }, priorStyle);
    }

    await ayu.click();
    // The buttons open voice mode; Back leaves it.
    const voice = page.getByRole("dialog", { name: "Ayu-വിനോട് സംസാരിക്കൂ" });
    await expect(voice).toBeVisible();
    await page.goBack();
    await expect(voice).toBeHidden();

    await record.click();
    await expect(page).toHaveURL(/\/consultation\/?$/);
    await expect(page.getByRole("heading", { name: "കൺസൾട്ടേഷൻ", exact: true })).toBeVisible();
    await page.goBack();
  }
});
