import { expect, test } from "@playwright/test";

const widths = [320, 390, 768, 1440];

test.describe("dictionary page", () => {
  test("shows all 8 categories at a glance on desktop and within two screens on mobile without overflow", async ({ page }) => {
    await page.goto("/knowledge/dictionary");
    await expect(page.getByRole("heading", { level: 1, name: "계층형 사전" })).toBeVisible();

    const toggles = page.locator("button[data-category][aria-expanded]");
    await expect(toggles).toHaveCount(8);
    for (let i = 0; i < 8; i++) {
      await expect(toggles.nth(i)).toHaveAttribute("aria-expanded", "false");
    }

    await page.setViewportSize({ width: 1440, height: 900 });
    const desktopMetrics = await page.evaluate(() => {
      const buttons = [...document.querySelectorAll("button[data-category][aria-expanded]")];
      const maxBottom = Math.max(...buttons.map((b) => b.getBoundingClientRect().bottom));
      return {
        scrollHeight: document.documentElement.scrollHeight,
        maxBottom,
      };
    });
    expect(desktopMetrics.scrollHeight).toBeLessThanOrEqual(6000);
    expect(desktopMetrics.maxBottom).toBeLessThanOrEqual(900);

    await page.setViewportSize({ width: 390, height: 844 });
    const mobileMetrics = await page.evaluate(() => {
      const buttons = [...document.querySelectorAll("button[data-category][aria-expanded]")];
      const maxBottom = Math.max(...buttons.map((b) => b.getBoundingClientRect().bottom));
      return { maxBottom };
    });
    expect(mobileMetrics.maxBottom).toBeLessThanOrEqual(844 * 2);

    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `overflow at ${width}px`).toBeLessThanOrEqual(0);
    }
  });

  test("expands category via keyboard, shares state in URL, and preserves it on back navigation", async ({ page }) => {
    await page.goto("/knowledge/dictionary");
    const firstToggle = page.locator("button[data-category][aria-expanded]").first();
    const categoryId = await firstToggle.getAttribute("data-category");
    await firstToggle.focus();
    await page.keyboard.press("Enter");
    await expect(firstToggle).toHaveAttribute("aria-expanded", "true");
    await expect(page).toHaveURL(new RegExp(`open=${categoryId}`));

    const firstNoteLink = page.locator(`#panel-${categoryId} a[href^="/knowledge/dictionary/"]`).first();
    await expect(firstNoteLink).toBeVisible();
    await firstNoteLink.click();
    await expect(page).toHaveURL(new RegExp(`/knowledge/dictionary/${categoryId}/`));
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`open=${categoryId}`));
    await expect(page.locator(`button[data-category="${categoryId}"]`)).toHaveAttribute("aria-expanded", "true");
  });

  test("expands search results and matches category count sum with total result count", async ({ page }) => {
    await page.goto("/knowledge/dictionary?q=react");
    await expect(page.locator('[role="status"]')).toHaveCount(0, { timeout: 10_000 });

    const countText = await page.locator('[aria-live="polite"]').textContent();
    const totalMatch = countText?.match(/(\d+)개 항목/);
    expect(totalMatch).not.toBeNull();
    const total = Number(totalMatch![1]);
    expect(total).toBeGreaterThan(0);

    const catCounts = await page.locator("[data-category-count]").allTextContents();
    const sum = catCounts.reduce((acc, text) => acc + Number(text.trim()), 0);
    expect(sum).toBe(total);

    const toggles = page.locator("button[data-category][aria-expanded]");
    const count = await toggles.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      await expect(toggles.nth(i)).toHaveAttribute("aria-expanded", "true");
    }
  });
});
