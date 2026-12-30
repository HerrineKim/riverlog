import { expect, test } from "@playwright/test";

const widths = [320, 390, 768, 1440];

test.describe("dictionary page", () => {
  test("shows all categories at a glance on desktop and within two screens on mobile without overflow or truncation", async ({ page }) => {
    await page.goto("/knowledge/dictionary");
    await expect(page.getByRole("heading", { level: 1, name: "계층형 사전" })).toBeVisible();

    const toggles = page.locator("button[data-category][aria-expanded]");
    const count = await toggles.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      await expect(toggles.nth(i)).toHaveAttribute("aria-expanded", "false");
      await expect(toggles.nth(i)).not.toHaveAttribute("aria-controls");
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

    await page.setViewportSize({ width: 320, height: 900 });
    const truncated = await page.evaluate(() =>
      [...document.querySelectorAll("button[data-category] span:nth-child(2)")].filter(
        (el) => el.scrollWidth > el.clientWidth + 1,
      ).length,
    );
    expect(truncated).toBe(0);
  });

  test("expands category in place, shares state in URL, preserves it on back navigation, and resets via header link", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/knowledge/dictionary");
    const backendToggle = page.locator('button[data-category="backend"]');
    const beforeBox = await backendToggle.boundingBox();
    expect(beforeBox).not.toBeNull();

    await backendToggle.focus();
    await page.keyboard.press("Enter");
    await expect(backendToggle).toHaveAttribute("aria-expanded", "true");
    await expect(backendToggle).toHaveAttribute("aria-controls", "panel-backend");
    await expect(page).toHaveURL(/open=backend/);

    const afterBox = await backendToggle.boundingBox();
    expect(afterBox).not.toBeNull();
    expect(Math.abs(afterBox!.x - beforeBox!.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(afterBox!.y - beforeBox!.y)).toBeLessThanOrEqual(1);

    const alignmentDiff = await page.evaluate(() => {
      const nameEl = document.querySelector('button[data-category="backend"] span:nth-child(2)');
      const panelEl = document.querySelector("#panel-backend");
      if (!nameEl || !panelEl) return 999;
      const panelPaddingLeft = parseFloat(getComputedStyle(panelEl).paddingLeft);
      const contentLeft = panelEl.getBoundingClientRect().left + panelPaddingLeft;
      return Math.abs(contentLeft - nameEl.getBoundingClientRect().left);
    });
    expect(alignmentDiff).toBeLessThanOrEqual(0.5);

    const firstNoteLink = page.locator('#panel-backend a[href^="/knowledge/dictionary/"]').first();
    await expect(firstNoteLink).toBeVisible();
    await firstNoteLink.click();
    await expect(page).toHaveURL(/\/knowledge\/dictionary\/backend\//);
    await page.goBack();
    await expect(page).toHaveURL(/open=backend/);
    await expect(page.locator('button[data-category="backend"]')).toHaveAttribute("aria-expanded", "true");

    await page.goto("/knowledge/dictionary?open=backend&q=react");
    await expect(page.locator("input[type=search]")).toHaveValue("react");
    await page.locator('header a[href="/knowledge/dictionary"]').first().click();
    await expect(page).toHaveURL(/\/knowledge\/dictionary$/);
    await expect(page.locator("input[type=search]")).toHaveValue("");
    await expect(page.locator('button[data-category="backend"]')).toHaveAttribute("aria-expanded", "false");
  });

  test("resets q on same-page link navigation in tags and preserves it on back navigation", async ({ page }) => {
    await page.goto("/knowledge/tags?q=react");
    await expect(page.locator("input[type=search]")).toHaveValue("react");
    await page.locator('a[href="/knowledge/tags"]').first().click();
    await expect(page).toHaveURL(/\/knowledge\/tags$/);
    await expect(page.locator("input[type=search]")).toHaveValue("");
    await page.goBack();
    await expect(page).toHaveURL(/\/knowledge\/tags\?q=react/);
    await expect(page.locator("input[type=search]")).toHaveValue("react");
  });

  test("waits for search results before expanding, matches counts, and hides toggle buttons during search", async ({ page }) => {
    await page.route("**/knowledge/dictionary.json", async (route) => {
      await new Promise((r) => setTimeout(r, 300));
      await route.continue();
    });

    await page.goto("/knowledge/dictionary?q=react");
    await expect(page.locator('button[data-category="frontend"]')).toHaveAttribute("aria-expanded", "false");

    await expect(page.locator('[role="status"]')).toHaveCount(0, { timeout: 10_000 });
    await expect(page.locator("button[data-category][aria-expanded]")).toHaveCount(0, { timeout: 10_000 });

    const countText = await page.locator('[aria-live="polite"]').textContent();
    const totalMatch = countText?.match(/^(\d+)개 항목/);
    expect(totalMatch).not.toBeNull();
    const total = Number(totalMatch![1]);
    expect(total).toBeGreaterThan(0);

    const catCounts = await page.locator("[data-category-count]").allTextContents();
    expect(catCounts.length).toBeGreaterThan(0);
    const sum = catCounts.reduce((acc, text) => acc + Number(text.trim()), 0);
    expect(sum).toBe(total);

    await page.locator("#cat-frontend h2").click();
    await expect(page).not.toHaveURL(/open=/);
  });
});
