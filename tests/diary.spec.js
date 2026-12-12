import { expect, test } from "@playwright/test";

test("the Pages entry point displays Fluent and saves lesson progress", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));

  const response = await page.goto("./");
  expect(response.status()).toBe(200);
  await expect(page).toHaveTitle("Fluent · English A2 → B2");
  await expect(page.locator(".brand")).toHaveText("FLUENT.");
  await expect(page.locator("footer")).toContainText("Fluent.");
  await expect(page.getByRole("heading", { name: "Fluent", exact: true })).toBeVisible();
  await expect(page.getByText("Speak with Confidence", { exact: true })).toBeVisible();
  await expect(page.locator("#totalDone")).toHaveText("0 / 300");

  await page.locator("#sessionMinutes").fill("50");
  await page.locator("#sessionNotes").fill("Practised asking follow-up questions.");
  for (const checkbox of await page.locator("[data-done]").all()) {
    await checkbox.check();
  }
  await page.locator("#completeSession").click();
  await expect(page.locator("#totalDone")).toHaveText("1 / 300");

  await page.reload();
  await expect(page.locator("#sessionMinutes")).toHaveValue("50");
  await expect(page.locator("#sessionNotes")).toHaveValue("Practised asking follow-up questions.");
  await expect(page.locator("#totalDone")).toHaveText("1 / 300");
  expect(errors).toEqual([]);
});

test("the Pages URL and index work offline after the first visit", async ({ page, context }) => {
  await page.goto("./");
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL))
    .toMatch(/\/fluent\/sw\.js$/);
  await page.locator("#sessionNotes").fill("Saved before going offline.");

  await context.setOffline(true);
  try {
    await page.goto("./?offline=1");
    await expect(page.locator("#sessionNotes")).toHaveValue("Saved before going offline.");
    await expect(page.locator(".grammar-topic h4")).toHaveText("Present Simple / Continuous");
    const extra = page.locator(".grammar-practice");
    await extra.locator("summary").click();
    await extra.locator("input").first().fill("cycles");
    await extra.getByRole("button", {name: "Проверить дополнительные ответы"}).click();
    await expect(extra.getByRole("status")).toHaveText("Верно 1 из 1 · всего заданий 15");
    await page.locator("#sessionMinutes").fill("45");
    await page.goto("index.html");
    await expect(page.locator("#sessionMinutes")).toHaveValue("45");
    await page.getByRole("tab", {name: "Глоссарий"}).click();
    await page.getByLabel("Поиск правила").fill("past participle");
    const participles = page.locator(".glossary-topic").filter({hasText: "Причастия и причастные обороты"});
    await participles.getByRole("button", {name: "V3", exact: true}).click();
    await expect(page.locator("#grammar-rule-48-1")).toBeFocused();
  } finally {
    await context.setOffline(false);
  }
});
