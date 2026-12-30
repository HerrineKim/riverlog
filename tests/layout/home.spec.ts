import { expect, test } from "@playwright/test";

const viewports = [
  { width: 1440, height: 900, minH1Size: 48 },
  { width: 390, height: 844, minH1Size: 36 },
];

for (const { width, height, minH1Size } of viewports) {
  test(`home hierarchy and first-screen elements at ${width}x${height}`, async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width, height },
      isMobile: width < 640,
      hasTouch: width < 640,
    });
    const page = await context.newPage();
    const response = await page.goto("/");
    expect(response?.status()).toBe(200);
    await page.evaluate(() => document.fonts.ready);

    const h1 = page.locator("main h1").first();
    await expect(h1).toBeVisible();
    await expect(h1).toContainText("River");
    await expect(h1).toContainText("Hyerin Kim");

    const h1Metrics = await h1.evaluate((el) => {
      const style = getComputedStyle(el);
      const h2 = document.querySelector("main h2");
      const h2Size = h2 ? parseFloat(getComputedStyle(h2).fontSize) : 0;
      const box = el.getBoundingClientRect();
      return {
        fontSize: parseFloat(style.fontSize),
        fontFamily: style.fontFamily,
        h2Size,
        bottom: box.bottom,
      };
    });

    expect(h1Metrics.fontSize).toBeGreaterThanOrEqual(minH1Size);
    expect(h1Metrics.fontSize).toBeGreaterThan(h1Metrics.h2Size);
    expect(h1Metrics.fontFamily).toMatch(/Instrument Serif/i);
    expect(h1Metrics.bottom).toBeLessThanOrEqual(height);

    const watermark = page.locator("main section").first().locator("svg[aria-hidden]").first();
    const wmBox = await watermark.boundingBox();
    expect(wmBox).not.toBeNull();
    expect(wmBox!.y).toBeLessThan(height);
    expect(wmBox!.y + wmBox!.height).toBeGreaterThan(0);
    expect(wmBox!.x).toBeLessThan(width);
    expect(wmBox!.x + wmBox!.width).toBeGreaterThan(0);

    if (width === 1440) {
      const blogWayfinder = page.locator('main section:first-of-type a[href="/blog"]').first();
      const knowledgeWayfinder = page.locator('main section:first-of-type a[href="/knowledge/dictionary"]').first();
      await expect(blogWayfinder).toBeVisible();
      await expect(knowledgeWayfinder).toBeVisible();
      const blogBox = await blogWayfinder.boundingBox();
      const knowledgeBox = await knowledgeWayfinder.boundingBox();
      expect(blogBox!.y + blogBox!.height).toBeLessThanOrEqual(height);
      expect(knowledgeBox!.y + knowledgeBox!.height).toBeLessThanOrEqual(height);
    }

    const contactSection = page.getByRole("region", { name: "연락·구독" });
    await expect(contactSection).toBeVisible();
    for (const name of [/RSS 구독/, /LinkedIn/, /GitHub/, /Email/]) {
      await expect(contactSection.getByRole("link", { name })).toBeVisible();
    }

    await context.close();
  });
}

test("home has no horizontal overflow across responsive widths and keeps 44px touch targets", async ({ browser }) => {
  for (const width of [320, 390, 768, 1440]) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      isMobile: width < 640,
      hasTouch: width < 640,
    });
    const page = await context.newPage();
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow, `overflow at ${width}px`).toBe(false);

    if (width === 390) {
      const smallWayfinderTargets = await page.evaluate(() => {
        const nav = document.querySelector('main nav[aria-label="바로가기"]');
        if (!nav) return [];
        return [...nav.querySelectorAll("a")]
          .filter((a) => {
            const r = a.getBoundingClientRect();
            return r.width < 44 || r.height < 44;
          })
          .map((a) => a.textContent?.trim());
      });
      expect(smallWayfinderTargets).toEqual([]);
    }

    await context.close();
  }
});
