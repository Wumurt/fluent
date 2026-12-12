import { expect, test } from "@playwright/test";

const journalKey = "english_diary_a2_b2_v1";

async function freezeTime(page) {
  const date = new Date("2026-01-03T11:59:59");
  await page.clock.install({ time: date });
  await page.clock.pauseAt(new Date("2026-01-03T12:00:00"));
}

async function openTab(page, name) {
  await page.getByRole("tab", { name, exact: true }).click();
}

async function addPractice(page, { minutes, category, description }) {
  const form = page.locator("#practiceForm");
  await form.getByLabel("Длительность, мин").fill(String(minutes));
  await form.getByLabel("Категория").selectOption(category);
  await form.getByLabel("Описание").fill(description);
  await form.getByRole("button", { name: "Записать практику" }).click();
}

test("the default stopwatch keeps running past an hour and saves elapsed time for the right lesson", async ({ page }) => {
  await freezeTime(page);
  await page.goto("./");
  await expect(page.locator("#clockModeLabel")).toHaveText("Секундомер занятия");
  await expect(page.locator("#clockPresets")).toBeHidden();
  await expect(page.locator("#timerDisplay")).toHaveText("00:00");

  await page.locator("#timerToggle").click();
  await page.clock.fastForward(62 * 60 * 1000 + 5000);
  await expect(page.locator("#timerDisplay")).toHaveText("1:02:05");
  await page.reload();
  await expect(page.locator("#timerToggle")).toHaveText("Пауза");
  await page.clock.fastForward(5000);
  await expect(page.locator("#timerDisplay")).toHaveText("1:02:10");

  await page.locator("#days [data-day='1']").click();
  await expect(page.locator("#timerDisplay")).toHaveText("00:00");
  await page.clock.fastForward(60 * 1000);
  await page.locator("#days [data-day='0']").click();
  await expect(page.locator("#timerToggle")).toHaveText("Старт");
  await expect(page.locator("#timerDisplay")).toHaveText("1:02:10");

  await page.locator("#timerReset").click();
  await expect(page.locator("#timerDisplay")).toHaveText("00:00");
  await page.locator("#timerToggle").click();
  await page.clock.fastForward(3 * 60 * 1000);
  page.once("dialog", (dialog) => dialog.accept());
  await page.locator("#completeSession").click();
  await expect(page.locator("#timerToggle")).toHaveText("Старт");
  await expect(page.locator("#clockSummary")).toContainText("1:05:10");
  await openTab(page, "Прогресс");
  await expect(page.locator("#timeCourse")).toHaveText("1 ч 5 мин");

  await openTab(page, "Занятие");
  await page.locator("#sessionMinutes").fill("70");
  await openTab(page, "Прогресс");
  await expect(page.locator("#timeTotal")).toHaveText("1 ч 10 мин");
  await expect(page.locator("#pSessions")).toHaveText("1");
});

test("the optional timer stops at its limit and accumulates new blocks separately", async ({ page }) => {
  await freezeTime(page);
  await page.goto("./");
  await openTab(page, "Настройки");
  await expect(page.locator("#clockMode")).toHaveValue("stopwatch");
  await page.locator("#clockMode").selectOption("timer");
  await page.reload();
  await expect(page.locator("#clockMode")).toHaveValue("timer");
  await openTab(page, "Занятие");
  await expect(page.locator("#timerDisplay")).toHaveText("50:00");
  await page.getByRole("button", { name: "5 мин", exact: true }).click();
  await page.locator("#timerToggle").click();
  await page.clock.fastForward(8 * 60 * 1000);
  await expect(page.locator("#timerDisplay")).toHaveText("00:00");
  await expect(page.locator("#timerState")).toHaveText("готово");
  await expect(page.locator("#clockSummary")).toContainText("05:00");
  await page.locator("#timerToggle").click();
  await page.clock.fastForward(2 * 60 * 1000);
  await expect(page.locator("#timerDisplay")).toHaveText("03:00");
  await openTab(page, "Настройки");
  await page.locator("#clockMode").selectOption("stopwatch");
  await openTab(page, "Занятие");
  await expect(page.locator("#timerDisplay")).toHaveText("00:00");
  await expect(page.locator("#clockSummary")).toContainText("07:00");
});

test("dated course and outside practice group by day, Monday-based week, month and year", async ({ page }) => {
  await freezeTime(page);
  await page.addInitScript(({key}) => {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, JSON.stringify({
      version: 1,
      sessions: {
        "1-0": {date: "2025-12-31", minutes: "40", complete: true, notes: "Lesson from v1"},
        "1-1": {minutes: "20"},
        "1-2": {date: "2025-12-26", minutes: "10"},
      },
      words: [],
      assessments: [],
    }));
  }, {key: journalKey});
  await page.goto("./");
  await expect(page.locator("#sessionNotes")).toHaveValue("Lesson from v1");
  await openTab(page, "Прогресс");
  await addPractice(page, {
    minutes: 25,
    category: "speaking",
    description: "Conversation with a language partner",
  });
  await expect(page.locator("#timeTotal")).toHaveText("1 ч 35 мин");
  await expect(page.locator("#timeCourse")).toHaveText("1 ч 10 мин");
  await expect(page.locator("#timePractice")).toHaveText("25 мин");
  await expect(page.locator("#undatedTime")).toContainText("20 мин");
  await expect(page.locator("#practiceHistory")).toContainText("Говорение · 25 мин");
  await expect(page.locator("#pSessions")).toHaveText("1");
  await expect(page.locator("#totalDone")).toHaveText("1 / 300");

  const row = (period) => page.locator(`#timeChart [data-period="${period}"] .time-duration`);
  const grouping = page.locator("#timeGrouping");
  await grouping.selectOption("day");
  await expect(row("2025-12-31")).toHaveText("40 мин");
  await expect(row("2026-01-03")).toHaveText("25 мин");
  await page.locator("#timePrev").click();
  await expect(row("2025-12-26")).toHaveText("10 мин");
  await page.locator("#timeNext").click();
  await expect(row("2026-01-03")).toHaveText("25 мин");

  await grouping.selectOption("week");
  await expect(row("2025-12-29")).toHaveText("1 ч 5 мин");
  await grouping.selectOption("month");
  await expect(row("2025-12-01")).toHaveText("50 мин");
  await expect(row("2026-01-01")).toHaveText("25 мин");
  await grouping.selectOption("year");
  await expect(row("2025-01-01")).toHaveText("50 мин");
  await expect(row("2026-01-01")).toHaveText("25 мин");
  await page.reload();
  await expect(grouping).toHaveValue("year");

  await page.locator("#practiceHistory").getByRole("button", { name: "Изменить" }).click();
  await page.locator("#practiceForm").getByLabel("Длительность, мин").fill("35");
  await page.locator("#practiceForm").getByLabel("Категория").selectOption("listening");
  await page.getByRole("button", { name: "Сохранить изменения" }).click();
  await expect(row("2026-01-01")).toHaveText("35 мин");
  await expect(page.locator("#practiceHistory")).toContainText("Аудирование · 35 мин");
  await expect(page.locator("#practiceHistory [data-practice-entry]")).toHaveCount(1);
  page.once("dialog", (dialog) => dialog.accept());
  await page.locator("#practiceHistory").getByRole("button", { name: "Удалить" }).click();
  await expect(page.locator("#timePractice")).toHaveText("0 мин");
  await expect(page.locator("#pSessions")).toHaveText("1");
});

test("a downloaded backup restores external practice and measured time as a paused snapshot", async ({ page }) => {
  await freezeTime(page);
  await page.goto("./");
  await page.locator("#timerToggle").click();
  await page.clock.fastForward(4 * 60 * 1000);
  await openTab(page, "Прогресс");
  await addPractice(page, { minutes: 15, category: "reading", description: "<story> Chapter one" });
  await openTab(page, "Настройки");
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Скачать JSON" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("fluent-backup-2026-01-03.json");
  const chunks = [];
  for await (const chunk of await download.createReadStream()) chunks.push(chunk);
  const buffer = Buffer.concat(chunks);

  await page.clock.fastForward(60 * 1000);
  await page.locator("#importFile").setInputFiles({
    name: download.suggestedFilename(),
    mimeType: "application/json",
    buffer,
  });
  await expect(page.locator("#importPreview")).toBeVisible();
  await page.getByRole("button", {name: "Заменить журнал"}).click();
  await expect(page.locator("#toast")).toContainText("Резервная копия восстановлена");
  await openTab(page, "Занятие");
  await expect(page.locator("#timerDisplay")).toHaveText("04:00");
  await expect(page.locator("#timerToggle")).toHaveText("Старт");
  await openTab(page, "Прогресс");
  await expect(page.locator("#timeTotal")).toHaveText("19 мин");
  await expect(page.locator("#practiceHistory")).toContainText("<story> Chapter one");
  await expect(page.locator("#practiceHistory story")).toHaveCount(0);
});
