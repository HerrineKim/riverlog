import { expect, test } from "@playwright/test";

const widths = [320, 390, 768, 1440];
const BEFORE_HEIGHT_1440 = 20222;

test.describe("blog index", () => {
  test("groups by year, aligns date column, reduces height, and keeps bold h1", async ({ page }) => {
    const res = await page.goto("/blog");
    expect(res?.status()).toBe(200);
    await page.evaluate(() => document.fonts.ready);

    const h1 = page.getByRole("heading", { level: 1, name: "글" });
    await expect(h1).toBeVisible();
    const weight = await h1.evaluate((el) => Number(getComputedStyle(el).fontWeight));
    expect(weight).toBeGreaterThanOrEqual(700);

    await page.setViewportSize({ width: 1440, height: 900 });
    const metrics = await page.evaluate(() => {
      const yearSections = [...document.querySelectorAll("section[data-year]")];
      const links = [...document.querySelectorAll("section[data-year] a[href^='/blog/']")];
      const visibleFirstScreen = links.filter((a) => {
        const r = a.getBoundingClientRect();
        return r.top >= 0 && r.bottom <= 900;
      }).length;
      const firstLink = links[0];
      const time = firstLink?.querySelector("time");
      const title = firstLink?.querySelector("h3");
      return {
        yearCount: yearSections.length,
        totalLinks: links.length,
        scrollHeight: document.documentElement.scrollHeight,
        visibleFirstScreen,
        dateLeft: time ? time.getBoundingClientRect().left : null,
        titleLeft: title ? title.getBoundingClientRect().left : null,
      };
    });

    expect(metrics.yearCount).toBeGreaterThanOrEqual(5);
    expect(metrics.totalLinks).toBe(97);
    expect(metrics.visibleFirstScreen).toBeGreaterThan(3);
    expect(metrics.scrollHeight).toBeLessThanOrEqual(Math.floor(BEFORE_HEIGHT_1440 * 0.75));
    expect(metrics.dateLeft).not.toBeNull();
    expect(metrics.titleLeft).not.toBeNull();
    expect(metrics.titleLeft!).toBeGreaterThan(metrics.dateLeft!);

    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `overflow at ${width}px`).toBeLessThanOrEqual(0);
    }
  });

  test("filters by tag with ?tag= URL sync, back navigation, live status, and empty state", async ({ page }) => {
    await page.goto("/blog");
    const status = page.getByRole("status");
    await expect(status).toContainText("97");

    const filterBtn = page.getByRole("button", { name: /회고/ });
    await filterBtn.click();
    await expect(page).toHaveURL(/\/blog\?tag=/);
    await expect(status).toContainText("60");

    await page.goBack();
    await expect(page).toHaveURL(/\/blog$/);
    await expect(status).toContainText("97");

    await page.goto("/blog?tag=__nonexistent__");
    await expect(status).toContainText("0");
    const resetBtn = page.getByRole("button", { name: "모든 글 보기" });
    await expect(resetBtn).toBeVisible();
    await resetBtn.click();
    await expect(page).toHaveURL(/\/blog$/);
    await expect(status).toContainText("97");
  });

  test("contains all post links in static HTML without JavaScript", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto("/blog");
    const count = await page.locator("main a[href^='/blog/']").count();
    expect(count).toBe(97);
    await context.close();
  });

  test("filter buttons meet 44px touch target on 390px touch viewport", async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    await page.goto("/blog");
    const buttons = page.locator("nav[aria-label='태그 필터'] button");
    const count = await buttons.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      const box = await buttons.nth(i).boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }
    await context.close();
  });
});

test.describe("blog post detail", () => {
  const detailPaths = [
    "/blog/okriran",
    "/blog/2024-hoesa-offsite-hugi-raseubegaseu-la-yeohaeng",
  ];

  for (const path of detailPaths) {
    test(`${path} aligns title, date, and body within 1px across viewports`, async ({ page }) => {
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);

      for (const width of widths) {
        await page.setViewportSize({ width, height: 900 });
        const layout = await page.evaluate(() => {
          const h1 = document.querySelector("h1")!.getBoundingClientRect();
          const time = document.querySelector("header time")!.getBoundingClientRect();
          const prose = document.querySelector("article .prose-river")!.getBoundingClientRect();
          return {
            h1Left: h1.left,
            timeLeft: time.left,
            proseLeft: prose.left,
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          };
        });
        expect(Math.abs(layout.h1Left - layout.proseLeft), `${path} ${width}px h1 vs prose`).toBeLessThanOrEqual(1);
        expect(Math.abs(layout.timeLeft - layout.proseLeft), `${path} ${width}px time vs prose`).toBeLessThanOrEqual(1);
        expect(layout.overflow, `${path} ${width}px overflow`).toBeLessThanOrEqual(0);
      }
    });
  }

  test("renders prev/next post navigation with clear date direction and no overflow", async ({ page }) => {
    await page.goto("/blog/2023nyeon-hoego");
    const nav = page.getByRole("navigation", { name: "이전·다음 글" });
    await expect(nav).toBeVisible();
    const links = nav.getByRole("link");
    await expect(links).toHaveCount(2);
    await expect(links.nth(0)).toContainText("이전");
    await expect(links.nth(1)).toContainText("다음");

    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      const cardBoxes = await links.evaluateAll((els) =>
        els.map((el) => {
          const title = el.querySelector("[data-pager-title]")!;
          return {
            height: el.getBoundingClientRect().height,
            clipped: title.scrollWidth > title.clientWidth || title.scrollHeight > title.clientHeight,
          };
        }),
      );
      for (const box of cardBoxes) {
        expect(box.clipped, `pager title clipped at ${width}px`).toBe(false);
      }
      if (width >= 768) {
        expect(cardBoxes[0]?.height).toBe(cardBoxes[1]?.height);
      }
    }
  });

  test("handles newest and oldest posts naturally in prev/next navigation", async ({ page }) => {
    await page.goto("/blog/ai-trading-data-platform-hackathon");
    const newestLinks = page.getByRole("navigation", { name: "이전·다음 글" }).getByRole("link");
    await expect(newestLinks).toHaveCount(1);
    await expect(newestLinks.first()).toContainText("이전 글");

    await page.goto("/blog/2019-sangbangi-eideureon-a-dren-gyoyuk-seopoteojeu");
    const oldestLinks = page.getByRole("navigation", { name: "이전·다음 글" }).getByRole("link");
    await expect(oldestLinks).toHaveCount(1);
    await expect(oldestLinks.first()).toContainText("다음 글");
  });
});
