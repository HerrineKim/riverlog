import { expect, test } from "@playwright/test";

const widths = [320, 390, 768, 1440];

test("/ops unauthenticated response headers and no data leak", async ({ page }) => {
  const response = await page.goto("/ops");
  expect(response?.status()).toBe(200);
  const headers = response?.headers() ?? {};
  expect(headers["cache-control"]).toContain("no-store");
  expect(headers["x-robots-tag"]).toContain("noindex");

  const bodyText = await page.locator("body").innerText();
  expect(bodyText).toContain("운영 대시보드 로그인");
  expect(bodyText).not.toContain("fictional-skill");
  expect(bodyText).not.toContain("sample-job");
});

test("/ops login fits 320, 390, 768, 1440 viewports without horizontal overflow", async ({ page }) => {
  await page.goto("/ops");
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    const { scrollWidth, clientWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(scrollWidth, `width ${width}`).toBeLessThanOrEqual(clientWidth);
  }
});
