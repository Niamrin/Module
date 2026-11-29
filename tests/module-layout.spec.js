import { test, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { demo } from "../src/model.js";

function layoutCourse() {
  const course = demo();
  const data = Object.fromEntries(course.blocks.map((b) => [b.type, b.data]));
  const long = "ДлинноеНазваниеБезПробелов".repeat(8);
  data.text.body = "## " + long;
  data.image.caption = data.list.items[0] = data.tabs.tabs[0].title = long;
  data.spoiler.title = data.quiz.questions[0].data.question = long;
  data.quiz.questions[0].data.options[0].text = long;
  data.carousel.slides = Array.from({ length: 30 }, () => ({
    ...data.carousel.slides[0],
    caption: long,
  }));
  data.mapping.points[0].x = data.mapping.points[0].y = 0;
  data.mapping.points[1].x = data.mapping.points[1].y = 100;
  data.spoiler.open = true;
  data.spoiler.blocks = [
    { type: "list", data: { ordered: true, items: [long] } },
  ];
  data.video.src = "https://example.invalid/lesson.mp4";
  return course;
}

async function fits(el, label) {
  const overflow = await el.evaluate(
    (node) => node.scrollWidth - node.clientWidth,
  );
  expect.soft(overflow, label).toBeLessThanOrEqual(1);
}

for (const width of [320, 900, 1440]) {
  test(`Модули редактора и урока при ширине ${width}px`, async ({
    page,
    context,
  }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route("https://example.invalid/**", (route) =>
      route.fulfill({ status: 204 }),
    );
    await page.goto("./");
    const course = layoutCourse();
    page.once("dialog", (dialog) => dialog.accept());
    await page.locator('input[accept*=".json"]').setInputFiles({
      name: "layout.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(course)),
    });
    const cards = page.locator("#canvas > article");
    await expect(cards.first().locator("h2")).toContainText("ДлинноеНазвание");
    await expect(cards).toHaveCount(9);
    for (const [i, block] of course.blocks.entries()) {
      const card = cards.nth(i);
      await card.locator(".card-name").first().click();
      await card
        .getByRole("button", { name: "Изменить", exact: true })
        .first()
        .click();
      await fits(
        card.locator(":scope > .block-content"),
        block.type + " editor",
      );
      await card.locator(":scope > .block-bar .edit-toggle").click();
    }
    await page.getByRole("button", { name: "Скачать ▾" }).click();
    const pending = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Урок для сотрудника (.html)" })
      .click();
    const file = testInfo.outputPath("layout.html");
    await (await pending).saveAs(file);
    await context.setOffline(true);
    await page.goto(pathToFileURL(file).href);
    const lesson = page.locator(".lesson");
    await expect(lesson.locator(":scope > article")).toHaveCount(9);
    await lesson.getByRole("button", { name: "Следующий слайд" }).click();
    const indicator = lesson.getByRole("button", { name: "Слайд 3", exact: true });
    const hitbox = await indicator.boundingBox();
    expect(hitbox.width).toBeGreaterThanOrEqual(24);
    expect(hitbox.height).toBeGreaterThanOrEqual(24);
    await indicator.click({ position: { x: 3, y: 3 } });
    await expect(indicator).toHaveAttribute("aria-current", "true");
    await indicator.press("Tab");
    await page.keyboard.press("Enter");
    await expect(lesson.getByRole("button", { name: "Слайд 4", exact: true })).toHaveAttribute("aria-current", "true");
    await lesson.locator(".hotspot").first().click();
    await expect(lesson.locator(".map-detail")).toBeVisible();
    await expect(lesson.locator("details li")).toBeVisible();
    await expect(lesson.locator("video")).toBeVisible();
    await lesson.getByRole("button", { name: "Начать тест" }).click();
    await lesson.getByRole("radio").first().check();
    for (const [i, block] of course.blocks.entries()) {
      await fits(
        lesson.locator(":scope > article").nth(i),
        block.type + " lesson",
      );
    }
    const wrap = await lesson.locator(".media-wrap:has(.mapbox)").boundingBox();
    for (const marker of (await lesson.locator(".hotspot").all()).slice(0, 2)) {
      const box = await marker.boundingBox();
      expect.soft(box.x).toBeGreaterThanOrEqual(wrap.x);
      expect.soft(box.y).toBeGreaterThanOrEqual(wrap.y);
      expect
        .soft(box.x + box.width)
        .toBeLessThanOrEqual(wrap.x + wrap.width + 1);
      expect
        .soft(box.y + box.height)
        .toBeLessThanOrEqual(wrap.y + wrap.height + 1);
    }
  });
}
