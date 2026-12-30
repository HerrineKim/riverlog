import { expect, test } from "@playwright/test";

for (const width of [320, 390, 1440]) {
  test.describe(`${width}px`, () => {
    test.use({ hasTouch: width < 640 });
    for (const action of ["expand", "search"]) {
      test(`dictionary keeps its position during ${action} at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: width === 320 ? 700 : 900 });
        const gate = Promise.withResolvers<void>();
        await page.route("**/knowledge/dictionary.json", async route => {
          await gate.promise;
          await route.continue();
        });
        await page.goto("/knowledge/dictionary");
        await page.evaluate(() => document.fonts.ready);
        const backend = page.locator('button[data-category="backend"]');
        const list = page.locator("#cat-frontend");
        const search = page.getByRole("searchbox");
        const position = () => (action === "expand" ? backend : list).evaluate(el => el.getBoundingClientRect().top);
        const before = await position();
        try {
          if (action === "expand") {
            await backend.click();
            await expect(backend).toHaveAttribute("aria-expanded", "true");
          } else {
            await search.fill("react");
            await expect(page.getByRole("status")).toBeAttached();
            expect.soft(Math.abs(await position() - before)).toBeLessThanOrEqual(1);
            await search.press("Enter");
            await expect(page.getByText("검색 대기 중")).toBeVisible();
          }
          await expect(page.getByRole("status")).toBeAttached();
          expect.soft(Math.abs(await position() - before)).toBeLessThanOrEqual(1);
        } finally {
          gate.resolve();
        }
        await expect(page.getByRole("status")).toHaveCount(0);
        await expect(page.getByRole("alert").filter({ hasText: "다시 불러오기" })).toHaveCount(0);
        expect(Math.abs(await position() - before)).toBeLessThanOrEqual(1);
      });
    }
  });
}
