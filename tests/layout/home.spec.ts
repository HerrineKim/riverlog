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

    const exploreNav = page.getByRole("navigation", { name: "둘러보기" });
    if (width === 1440) {
      await expect(exploreNav).toBeVisible();
      const blogWayfinder = exploreNav.locator('a[href="/blog"]');
      const knowledgeWayfinder = exploreNav.locator('a[href="/knowledge/dictionary"]');
      await expect(blogWayfinder).toBeVisible();
      await expect(knowledgeWayfinder).toBeVisible();
      const blogBox = await blogWayfinder.boundingBox();
      const knowledgeBox = await knowledgeWayfinder.boundingBox();
      expect(blogBox!.y + blogBox!.height).toBeLessThanOrEqual(height);
      expect(knowledgeBox!.y + knowledgeBox!.height).toBeLessThanOrEqual(height);
    } else {
      await expect(exploreNav).toBeHidden();
    }

    const careerList = page.locator("main section:first-of-type .prose > ul").first();
    await expect(careerList).toBeVisible();
    const careerMetrics = await careerList.evaluate((ul) => {
      const borderLeftWidth = parseFloat(getComputedStyle(ul).borderLeftWidth);
      const items = [...ul.children].map((li) => {
        const r = li.getBoundingClientRect();
        return { left: Math.round(r.left), top: Math.round(r.top) };
      });
      return { borderLeftWidth, items };
    });
    expect(careerMetrics.borderLeftWidth).toBeGreaterThan(0);
    expect(careerMetrics.items.length).toBeGreaterThanOrEqual(5);
    if (width === 390) {
      const firstLeft = careerMetrics.items[0]!.left;
      for (let i = 0; i < careerMetrics.items.length; i += 1) {
        const item = careerMetrics.items[i]!;
        expect(item.left).toBe(firstLeft);
        if (i > 0) {
          expect(item.top).toBeGreaterThan(careerMetrics.items[i - 1]!.top);
        }
      }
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
  for (const width of [320, 390, 768, 1024, 1440]) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      isMobile: width < 640,
      hasTouch: width < 640,
    });
    const page = await context.newPage();
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);

    const { scrollWidth, clientWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(scrollWidth, `overflow at ${width}px: ${scrollWidth} > ${clientWidth}`).toBeLessThanOrEqual(clientWidth);

    const exploreNav = page.getByRole("navigation", { name: "둘러보기" });
    if (width >= 1024) {
      await expect(exploreNav).toBeVisible();
      const linkMetrics = await exploreNav.locator("a").evaluateAll((links) =>
        links.map((a) => {
          const r = a.getBoundingClientRect();
          return {
            text: a.textContent?.trim(),
            width: r.width,
            height: r.height,
          };
        }),
      );
      expect(linkMetrics.length).toBeGreaterThan(0);
      for (const link of linkMetrics) {
        expect(link.width, `${link.text} width at ${width}px`).toBeGreaterThanOrEqual(44);
        expect(link.height, `${link.text} height at ${width}px`).toBeGreaterThanOrEqual(44);
      }
    } else {
      await expect(exploreNav).toBeHidden();
    }

    await context.close();
  }
});

for (const width of [320, 390, 640, 1440]) {
  test(`career periods align without wrapping at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);

    const periods = await page.locator("main section:first-of-type .prose > ul:first-of-type > li > p:first-child").evaluateAll((rows) =>
      rows.map((row) => {
        const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const node = walker.currentNode;
          const match = node.textContent?.match(/\d{4}\.\d{2} ~ (현재|\d{4}\.\d{2})/);
          if (match?.index === undefined) continue;
          const range = document.createRange();
          range.setStart(node, match.index);
          range.setEnd(node, match.index + match[0].length);
          const { x, top } = range.getBoundingClientRect();
          return { x, lines: range.getClientRects().length, below: top >= row.querySelector("strong")!.getBoundingClientRect().bottom };
        }
        throw new Error(`Missing career period in ${row.textContent}`);
      }),
    );

    expect(periods).toHaveLength(6);
    expect(new Set(periods.map(({ x }) => x)).size).toBe(1);
    for (const period of periods) {
      expect(period.lines).toBe(1);
      expect(period.below).toBe(width < 640);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}
