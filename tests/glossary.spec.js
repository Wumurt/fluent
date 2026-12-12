import { expect, test } from "@playwright/test";

test("the glossary indexes every topic and card at its original course week", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("tab", {name: "Глоссарий"}).click();
  await expect(page.getByRole("heading", {name: "Глоссарий грамматики"})).toBeVisible();
  const expected = await page.evaluate(() => ({
    rules: Object.values(grammarCards).flat().length,
    errors: glossaryIndex.filter(({week, english, section, rules}) =>
      isReview(week) || weekUnits(week)[0].g !== english || !glossarySections[section] ||
      glossaryTopics[english][2].length !== rules.length ||
      rules.some(({index}) => !glossaryTopics[english][2][index])),
  }));
  expect(expected.errors).toEqual([]);
  await expect(page.locator(".glossary-topic")).toHaveCount(48);
  await expect(page.locator("#glossaryResults [data-rule-index]")).toHaveCount(expected.rules);
});

test("Russian and English search jump to the exact rule and retain the search on return", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("tab", {name: "Глоссарий"}).click();
  const search = page.getByLabel("Поиск правила");
  await search.fill("гЕРунДий");
  const firstTopic = page.locator(".glossary-topic").filter({hasText: "Настоящее простое и длительное время"});
  await expect(firstTopic.locator("[data-rule-index]")).toHaveCount(1);
  await firstTopic.getByRole("button", {name: "Герундий", exact: true}).click();
  await expect(page.locator("#workLabel")).toHaveText("Неделя 1 / Занятие A");
  const gerund = page.locator("#grammar-rule-1-3");
  await expect(gerund).toBeFocused();
  await expect(gerund.getByRole("heading", {name: "Герундий"})).toBeInViewport();

  await page.getByRole("button", {name: "Глоссарий правил"}).click();
  await expect(search).toHaveValue("гЕРунДий");
  await search.fill("present continuous");
  const future = page.locator(".glossary-topic").filter({hasText: "Going to / will / Present Continuous"});
  await expect(future.locator("[data-rule-index]")).toHaveCount(1);
  await future.getByRole("button", {name: "Present Continuous", exact: true}).click();
  await expect(page.locator("#workLabel")).toHaveText("Неделя 4 / Занятие A");
  const arrangement = page.locator("#grammar-rule-4-2");
  await expect(arrangement).toBeFocused();
  await expect(arrangement).toContainText("Уже есть договорённость");
});

test("a section filter supports browsing and opening the whole topic", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("tab", {name: "Глоссарий"}).click();
  const section = page.locator("#glossarySection");
  await section.selectOption("conditionals");
  await expect(page.locator("#glossaryResults h3")).toHaveText("Условные предложения");

  const search = page.getByLabel("Поиск правила");
  await search.fill("123missing");
  await expect(page.locator("#glossaryResults")).toContainText("Правила не найдены");
  await page.getByRole("button", {name: "Сбросить"}).click();
  await expect(section).toHaveValue("");
  await expect(search).toBeFocused();
  await expect(page.locator(".glossary-topic")).toHaveCount(48);

  await section.selectOption("conditionals");
  const mixed = page.locator(".glossary-topic").filter({hasText: "Смешанные условные предложения"});
  await mixed.locator("summary").click();
  await mixed.getByRole("button", {name: "Открыть всю тему"}).click();
  await expect(page.locator("#workLabel")).toHaveText("Неделя 47 / Занятие A");
  await expect(page.locator("#grammar-topic-47")).toBeFocused();
  await expect(page.getByRole("heading", {name: "Mixed Conditionals"})).toBeInViewport();
});
