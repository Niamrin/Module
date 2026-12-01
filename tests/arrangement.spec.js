import { expect, test } from "@playwright/test";
import { pathToFileURL } from "node:url";

async function openCourse(page, format, blocks) {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.addInitScript((course) => {
    localStorage.setItem("course-builder-vue3-v1", JSON.stringify(course));
  }, {
    title: "Раскладка модулей",
    format,
    slides: [{ id: "slide", title: "Слайд", flexibleSize: true }],
    blocks,
  });
  await page.goto("./");
}

function textBlock(id, extra) {
  return { id, type: "text", slideId: "slide", data: { body: id }, ...extra };
}

test("На странице соседние модули делят строку и складываются на узком экране", async ({ page, context }, testInfo) => {
  await openCourse(page, "page", [
    textBlock("first", { pageSize: { width: 60, height: 160 } }),
    textBlock("second", { pageSize: { width: 40, height: 130 } }),
  ]);
  const first = page.locator("#block-first");
  const second = page.locator("#block-second");
  await expect(first).toBeVisible();
  await expect(second).toBeVisible();
  const left = await first.boundingBox();
  const right = await second.boundingBox();
  expect(right.y).toBeCloseTo(left.y, 0);
  expect(right.x).toBeGreaterThanOrEqual(left.x + left.width);

  await page.getByRole("button", { name: /Предпросмотр/ }).click();
  const modules = page.locator(".lesson > article");
  await expect(modules).toHaveCount(2);
  expect((await modules.first().boundingBox()).y).toBeCloseTo((await modules.last().boundingBox()).y, 0);

  await page.getByRole("button", { name: "Скачать ▾" }).click();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Урок для сотрудника (.html)" }).click();
  const file = testInfo.outputPath("arrangement.html");
  await (await pending).saveAs(file);
  await context.setOffline(true);
  await page.goto(pathToFileURL(file).href);
  expect((await modules.first().boundingBox()).y).toBeCloseTo((await modules.last().boundingBox()).y, 0);
  await page.setViewportSize({ width: 320, height: 900 });
  expect((await modules.last().boundingBox()).y).toBeGreaterThan((await modules.first().boundingBox()).y);
});

test("На гибком слайде новый модуль занимает узкое место справа", async ({ page }) => {
  await openCourse(page, "presentation", [
    textBlock("first", { placement: { x: 0, y: 0, width: 8, height: 5 } }),
  ]);
  await page.locator(".palette-btn").getByText("Текст", { exact: true }).click();
  const cards = page.locator("#canvas > article");
  await expect(cards).toHaveCount(2);
  const right = cards.last();
  await expect(right).toHaveCSS("grid-column-start", "9");
  await expect(right).toHaveCSS("grid-column-end", "span 4");
  await expect(right).toHaveCSS("grid-row-start", "1");
});
