import { expect, test } from "@playwright/test";

test("the full course has theory, unique exercises and answer keys", async ({ page }) => {
  await page.goto("./");
  const problems = await page.evaluate(() => {
    const errors = [];
    const names = units.map(({g}) => g);
    if (new Set(names).size !== 48 || Object.keys(grammarLessons).length !== 48 ||
        Object.keys(grammarCards).length !== 48) {
      errors.push("Expected 48 matching grammar topics");
    }

    for (const {g, q} of units) {
      const theory = grammarLessons[g];
      if (!theory) {
        errors.push(g + ": missing grammar lesson");
        continue;
      }
      if (![theory.use, theory.form, theory.note].every((part) => part.trim()) ||
          theory.examples.length < 2 || theory.practice.length < 12 ||
          theory.practice.length > 20 || q.length !== 3) {
        errors.push(g + ": incomplete theory or exercises");
      }
      const prompts = theory.practice.map(([prompt]) => prompt.trim().toLowerCase());
      if (new Set(prompts).size !== prompts.length) errors.push(g + ": duplicate prompts");
      const cards = grammarCards[g];
      if (!cards || cards.length < 2 || cards.some(([title, use, formula, example]) =>
        !title || !use || !formula || example.split("*").length < 3 || example.split("*").length % 2 !== 1)) {
        errors.push(g + ": incomplete visual rules");
      }
      for (const [prompt, answers] of theory.practice) {
        const keys = [answers].flat();
        if (prompt.split("___").length !== 2 || !keys.length ||
            !keys.every((key) => typeof key === "string" && key.trim())) {
          errors.push(g + ": invalid exercise " + prompt);
        }
      }
    }

    for (let week = 1; week <= 60; week++) {
      const review = week % 5 === 0;
      const main = miniQuizQuestions(week, 0);
      const extra = extraQuizGroups(week).flatMap(({questions}) => questions);
      const expectedExtra = review ? 16 : grammarLessons[weekUnits(week)[0].g].practice.length;
      if (main.length !== (review ? 12 : 3) || extra.length !== expectedExtra) {
        errors.push("Wrong quiz size for week " + week);
      }
      const wrapUp = miniQuizQuestions(week, 4);
      for (const quiz of [[...main, ...extra], wrapUp]) {
        if (quiz.some(({prompt, answers}) => !prompt || !answers) ||
            new Set(quiz.map(({id}) => id)).size !== quiz.length) {
          errors.push("Invalid question IDs or answers in week " + week);
        }
      }
    }

    for (const [field, originalField] of [["reading", "reading"], ["audio", "audio"],
        ["grammar", "s"], ["speaking", "s"], ["writing", "w"]]) {
      const originals = new Set(units.map((unit) => unit[originalField]));
      const reviews = moduleReviews.map((review) => review[field]);
      if (reviews.length !== 12 || new Set(reviews).size !== 12 ||
          reviews.some((value) => !value?.trim() || originals.has(value))) {
        errors.push("Missing or repeated review material: " + field);
      }
    }
    return errors;
  });
  expect(problems).toEqual([]);
});

test("the grammar material is available when index.html is opened directly", async ({ page }) => {
  await page.goto(new URL("../index.html", import.meta.url).href);
  await expect(page.locator(".grammar-topic h4")).toHaveText("Present Simple / Continuous");
  await page.locator(".grammar-practice summary").click();
  await expect(page.locator(".grammar-practice input").first()).toBeVisible();
});

test("optional practice checks only attempted answers and preserves the main quiz score", async ({ page }) => {
  await page.goto("./");
  const theory = page.locator(".grammar-topic");
  await expect(theory.getByRole("heading", {level: 4})).toHaveText("Present Simple / Continuous");
  await expect(theory.locator(".grammar-rule")).toHaveCount(4);
  await expect(theory.locator("mark").filter({hasText: "is working"})).toBeVisible();
  await expect(theory.getByLabel("Схема").first()).toContainText("he/she/it + V-s");
  await expect(theory.getByText("Как построить")).toBeHidden();
  await theory.getByText("Подробнее о правиле").click();
  await expect(theory.getByText("Как построить")).toBeVisible();
  await expect(theory.locator(".grammar-examples").getByText("Does he usually drive?", {exact: false})).toBeVisible();

  const main = page.locator("[data-quiz-panel='main']");
  await main.locator("[data-response='q0']").fill("walks");
  await main.locator("[data-response='q1']").fill("is taking");
  await main.locator("[data-response='q2']").fill("don’t work");
  await main.getByRole("button", {name: "Проверить ответы"}).click();
  await expect(main.getByRole("status")).toHaveText("3/3 · 100% по ключам");

  const extra = page.locator("details[data-quiz-panel='extra']");
  const extraFields = extra.locator("input");
  await expect(extraFields).toHaveCount(15);
  await expect(extraFields.first()).toBeHidden();
  await extra.locator("summary").click();
  await expect(extraFields.first()).toBeVisible();
  await extra.getByRole("button", {name: "Проверить дополнительные ответы"}).click();
  await expect(extra.getByRole("status")).toHaveText("Введи хотя бы один ответ.");
  await extraFields.nth(0).fill("cycles");
  await extraFields.nth(1).fill("knocks");
  await extraFields.nth(2).fill("do  not play");
  await extra.getByRole("button", {name: "Проверить дополнительные ответы"}).click();
  await expect(extra.getByRole("status")).toHaveText("Верно 2 из 3 · всего заданий 15");
  await expect(extra.locator("#feedback-extra0-1")).toHaveText("Ключ: is knocking");
  await expect(extra.locator("#feedback-extra0-3")).toBeEmpty();
  await expect(main.getByRole("status")).toHaveText("3/3 · 100% по ключам");

  await page.reload();
  await expect(extraFields.first()).toBeHidden();
  await extra.locator("summary").click();
  await expect(extraFields.first()).toHaveValue("cycles");
  await expect(main.getByRole("status")).toHaveText("Последний результат: 100%");
});

test("the review week covers all four topics with 16 optional questions", async ({ page }) => {
  await page.goto("./");
  await page.locator("[data-week='5']").click();
  await expect(page.locator(".grammar-topic")).toHaveCount(4);
  await expect(page.locator(".grammar-review[open]")).toHaveCount(0);
  const pastTopic = page.locator(".grammar-review").filter({has: page.getByRole("heading", {name: "Past Simple", exact: true})});
  await pastTopic.locator("summary").first().click();
  await expect(pastTopic.locator(".grammar-rule").first()).toBeVisible();
  const extra = page.locator(".grammar-practice");
  await extra.getByText("Дополнительная практика · 16 заданий").click();
  await expect(extra.locator(".quiz-group")).toHaveCount(4);
  await expect(extra.locator("input")).toHaveCount(16);
  await expect(extra.getByRole("heading", {name: "Past Simple", exact: true})).toBeVisible();
  await page.locator("[data-day='1']").click();
  await expect(page.locator(".grammar-practice")).toHaveCount(0);
});

test("the first lesson distinguishes the gerund from the participle and checks both", async ({ page }) => {
  await page.goto("./");
  const theory = page.locator(".grammar-theory");
  await expect(theory.getByRole("heading", {name: "Герундий"})).toBeVisible();
  await expect(theory.getByText("am / is / are", {exact: true})).toBeVisible();
  await expect(theory.getByText("+ причастие с -ing", {exact: true})).toBeVisible();
  await theory.getByText("Подробнее о правиле").click();
  await expect(theory.getByText(/причастие настоящего времени \(present participle\)/)).toBeVisible();

  const extra = page.locator(".grammar-practice");
  await extra.locator("summary").click();
  await extra.locator("[data-response='extra0-12']").fill("present participle");
  await extra.locator("[data-response='extra0-13']").fill("герундий");
  await extra.locator("[data-response='extra0-14']").fill("making");
  await extra.getByRole("button", {name: "Проверить дополнительные ответы"}).click();
  await expect(extra.getByRole("status")).toHaveText("Верно 3 из 3 · всего заданий 15");
});

test("weeks five and ten signal review and use new reading, audio, speaking and writing", async ({ page }) => {
  await page.goto("./");
  for (const [module, first, last, reading, audio, speaking, writing] of [
    ["0", 1, 5, "Amir usually works from home", "Hi, Eva", "A new neighbour wants", "short note to a new neighbour"],
    ["1", 6, 10, "There is a small park", "The park has two gates", "Plan an inexpensive picnic", "friends joining your picnic"],
  ]) {
    await page.locator("#moduleSelect").selectOption(module);
    await page.locator("[data-day='1']").click();
    const readingBlock = page.locator("#taskList .english").first();
    await expect(readingBlock).not.toContainText(reading);
    await page.locator(`[data-week="${last}"]`).click();
    await expect(page.locator(`[data-week="${last}"]`)).toContainText("Повтор");
    await expect(page.locator("#phase")).toContainText(`Темы недель с ${first} по ${last - 1}`);
    await expect(readingBlock).toContainText(reading);

    await page.locator("[data-day='2']").click();
    await expect(page.locator("#taskList [data-audio]")).toHaveCount(1);
    const transcript = page.locator("#taskList details").first();
    await transcript.locator("summary").click();
    await expect(transcript.locator(".english")).toContainText(audio);

    await page.locator("[data-day='3']").click();
    await expect(page.locator("#taskList .english").first()).toContainText(speaking);
    await page.locator("[data-day='4']").click();
    await expect(page.locator("#taskList .english").first()).toContainText(writing);
  }
});

test("repaired prompts reuse saved answers and accept equivalent grammar forms", async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem("english_diary_a2_b2_v1")) return;
    localStorage.setItem("english_diary_a2_b2_v1", JSON.stringify({
      version: 2,
      week: 24,
      day: 0,
      words: [],
      assessments: [],
      sessions: {"24-0": {responses: {q1: "might", q3: "can’t", q5: "must"}}},
    }));
  });
  await page.goto("./");
  const main = page.locator("[data-quiz-panel='main']");
  await expect(main.getByRole("textbox")).toHaveCount(3);
  await expect(main.getByLabel(/The lights are off; they ___ be asleep/)).toHaveValue("might");
  await expect(main.getByLabel(/That ___ be his car; he sold it/)).toHaveValue("can’t");
  await main.locator("[data-response='q1']").fill("could");
  await main.locator("[data-response='q3']").fill("cannot");
  await main.getByRole("button", {name: "Проверить ответы"}).click();
  await expect(main.getByRole("status")).toHaveText("3/3 · 100% по ключам");

  await page.locator("#moduleSelect").selectOption("5");
  await page.locator("[data-week='28']").click();
  await main.locator("[data-response='q0']").fill("—");
  await main.getByRole("button", {name: "Проверить ответы"}).click();
  await expect(main.locator("#feedback-q0")).toHaveText("✓ Верно");
});
