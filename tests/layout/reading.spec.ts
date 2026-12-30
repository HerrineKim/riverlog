import { expect, test } from "@playwright/test";

const sql = "/knowledge/dictionary/backend/databases/sql-basics";

test.use({ hasTouch: true, reducedMotion: "reduce" });

const screens: [number, number][] = [[320, 700], [390, 844], [768, 1024], [1440, 900]];
for (const [width, height] of screens) {
  test(`노트 탐색과 본문이 겹치지 않는다 (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto(sql);
    const main = page.getByRole("main");
    await expect(main.locator("h1")).toHaveCSS("font-size", width < 640 ? "36px" : "48px");
    const triggers = main.locator('button[aria-haspopup="dialog"]');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    if (width === 1440) {
      await expect(triggers.first()).toBeHidden();
      await expect(page.getByRole("navigation", { name: "목차", exact: true })).toBeVisible();
      return;
    }

    const summaries = main.locator("summary");
    await expect(summaries.first()).toBeVisible();
    for (const summary of await summaries.all()) {
      expect((await summary.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    }

    const table = main.locator("thead").first();
    await table.evaluate(el => window.scrollBy(0, el.getBoundingClientRect().top - innerHeight + 64));
    await expect(triggers.first()).toBeInViewport();
    for (const trigger of await triggers.all()) {
      const rect = await trigger.boundingBox();
      expect(rect?.height).toBeGreaterThanOrEqual(44);
      expect(rect && rect.y + rect.height).toBeLessThanOrEqual(110);
    }
    const header = await table.boundingBox();
    expect(header && header.y + header.height).toBeLessThanOrEqual(height);
    await main.locator("table").last().evaluate(el => el.scrollIntoView({ block: "center" }));
    await expect(triggers.first()).toBeInViewport();
    const dialog = page.getByRole("dialog");
    const connections = main.getByRole("button", { name: "연결된 노트", exact: true });
    await connections.press("Enter");
    await expect(dialog.getByRole("region", { name: "연결된 노트" })).toBeInViewport();
    await page.keyboard.press("Escape");
    await expect(connections).toBeFocused();
    await main.getByRole("button", { name: "목차", exact: true }).tap();
    const link = dialog.getByRole("link").nth(2);
    const href = await link.getAttribute("href");
    await link.tap();
    await expect(dialog).toBeHidden();
    expect(href).toBeTruthy();
    await expect.poll(() => page.evaluate(hash => {
      const heading = document.getElementById(decodeURIComponent(hash?.slice(1) ?? ""));
      const top = heading?.getBoundingClientRect().top;
      return top !== undefined && top >= 102 && top < innerHeight;
    }, href)).toBe(true);
  });
}

for (const path of ["/portfolio", "/portfolio/namkwang"]) {
  test(`한글 제목과 단위 크기 ${path}`, async ({ page }) => {
    await page.goto(path);
    const heading = page.getByRole("heading", { level: 1 });
    const metric = page.locator("dd").filter({ hasText: /^30분→3분$/ });
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await expect(heading).toHaveCSS("font-size", width < 640 ? "36px" : "48px");
      await expect(heading).toHaveCSS("font-weight", "700");
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      const first = page.locator("dd").filter({ hasText: /^11개$/ });
      const second = page.locator("dd").filter({ hasText: /^94%$/ });
      await expect(first).toBeVisible();
      await expect(second).toBeVisible();
      expect((await first.boundingBox())?.y).toBe((await second.boundingBox())?.y);
      await expect(metric.getByText("분", { exact: true })).toHaveCount(2);
      expect(await metric.evaluate(el => {
        const style = getComputedStyle(el);
        return Array.from(el.children).every(unit =>
          getComputedStyle(unit).verticalAlign === "baseline" &&
          parseFloat(getComputedStyle(unit).fontSize) < parseFloat(style.fontSize)
        );
      })).toBe(true);
    }
  });
}
