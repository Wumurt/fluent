import { expect, test } from "@playwright/test";

const journalKey = "english_diary_a2_b2_v1";

test("one word can be saved from a lesson or the vocabulary tab without adding the whole set", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", {name: "Сохранить слово: routine"}).click();
  await expect(page.getByRole("button", {name: "В словаре: routine"})).toBeDisabled();
  await expect(page.getByRole("button", {name: "Сохранить слово: commute"})).toBeEnabled();

  await page.getByRole("tab", {name: "Словарь"}).click();
  await expect(page.locator("#wordList tbody tr")).toHaveCount(1);
  await expect(page.locator("#wordList")).toContainText("routine");
  await page.getByRole("button", {name: "Сохранить слово: commute"}).click();
  await page.reload();
  await expect(page.locator("#wordList tbody tr")).toHaveCount(2);
  const words = page.locator("#weekVocabulary");
  await expect(words.getByRole("button", {name: "В словаре: commute"})).toBeDisabled();
  await expect(words.getByRole("button", {name: "Сохранить слово: schedule"})).toBeEnabled();

  await words.getByRole("button", {name: "Сохранить все слова"}).click();
  await expect(page.locator("#wordList tbody tr")).toHaveCount(5);
  await page.getByRole("tab", {name: "Занятие"}).click();
  await expect(page.getByRole("button", {name: "В словаре: schedule"})).toBeDisabled();
});

test("the theme follows the system by default, with persistent manual overrides", async ({ page }) => {
  await page.emulateMedia({colorScheme: "dark"});
  await page.goto("./");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(17, 25, 23)");
  await expect(page.locator("#sessionNotes")).toHaveCSS("background-color", "rgb(27, 40, 36)");
  await expect(page.locator(".grammar-rule").first()).toHaveCSS("background-color", "rgb(27, 40, 36)");

  await page.getByRole("tab", {name: "Настройки"}).click();
  const theme = page.getByLabel("Тема оформления");
  await expect(theme).toHaveValue("system");
  await page.emulateMedia({colorScheme: "light"});
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await theme.selectOption("dark");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(theme).toHaveValue("dark");
  await theme.selectOption("light");
  await page.emulateMedia({colorScheme: "dark"});
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await theme.selectOption("system");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("backup preview protects current records when cancelled, invalid or blocked by storage", async ({ page }) => {
  await page.goto("./");
  await page.locator("#sessionNotes").fill("Current notes");
  await page.getByRole("button", {name: "Сохранить слово: routine"}).click();
  await page.getByRole("button", {name: "Данные", exact: true}).click();
  await expect(page.getByRole("heading", {name: "Резервная копия"})).toBeVisible();
  const choose = page.locator("#importFile");
  const preview = page.locator("#importPreview");
  const getSaved = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), journalKey);

  await choose.setInputFiles({name: "invalid.json", mimeType: "application/json", buffer: Buffer.from("{")});
  await expect(page.locator("#backupNotice")).toContainText("Не удалось прочитать файл");
  await expect(preview).toBeHidden();
  expect((await getSaved()).sessions["1-0"].notes).toBe("Current notes");

  const versionOne = {
    version: 1,
    sessions: {"1-0": {notes: "Restored notes", complete: true}},
    words: [],
    assessments: [],
  };
  const file = {
    name: "old-diary.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(versionOne)),
  };
  await choose.setInputFiles(file);
  await expect(preview.getByRole("row", {name: "Слова 1 0"})).toBeVisible();
  await expect(preview).toContainText("old-diary.json");
  await preview.getByRole("button", {name: "Отмена"}).click();
  await expect(preview).toBeHidden();
  expect((await getSaved()).words).toHaveLength(1);

  await choose.setInputFiles(file);
  await expect(preview).toBeVisible();
  const downloadEvent = page.waitForEvent("download");
  await preview.getByRole("button", {name: "Скачать текущий журнал"}).click();
  const download = await downloadEvent;
  const chunks = [];
  for await (const chunk of await download.createReadStream()) chunks.push(chunk);
  const original = JSON.parse(Buffer.concat(chunks).toString());
  expect(original.sessions["1-0"].notes).toBe("Current notes");
  expect(original.words[0].en).toBe("routine");

  await page.evaluate((key) => {
    const setItem = Storage.prototype.setItem;
    window.blockDiaryWrite = true;
    Storage.prototype.setItem = function (item, value) {
      if (item === key && window.blockDiaryWrite) throw new DOMException("Test storage failure", "QuotaExceededError");
      return setItem.call(this, item, value);
    };
  }, journalKey);
  await preview.getByRole("button", {name: "Заменить журнал"}).click();
  await expect(page.locator("#backupNotice")).toContainText("Браузер не смог сохранить импорт");
  await expect(preview).toBeVisible();
  expect((await getSaved()).sessions["1-0"].notes).toBe("Current notes");

  await page.evaluate(() => {window.blockDiaryWrite = false;});
  await preview.getByRole("button", {name: "Заменить журнал"}).click();
  await expect(page.locator("#sessionNotes")).toHaveValue("Restored notes");
  await page.reload();
  await expect(page.locator("#sessionNotes")).toHaveValue("Restored notes");
  expect((await getSaved()).words).toHaveLength(0);
});
