import { expect, test } from "@playwright/test";
import { formatDate } from "../../src/lib/format";
import { dateText, readSection, stringList } from "../../src/lib/vault";

const posts = readSection("blog").sort((a, b) => dateText(b.data.date).localeCompare(dateText(a.data.date)));
function postAt(index: number) {
  const post = posts.at(index);
  if (!post) throw new Error(`No published blog post at index ${index}`);
  return post;
}

const total = `총 ${posts.length}편`;
const tagCount = (tag: string) => posts.filter(({ data }) => stringList(data.tags).includes(tag)).length;
const widths = [320, 390, 768, 1024, 1440];
const baselineHeightPerPost = 20222 / 97;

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
    expect(metrics.totalLinks).toBe(posts.length);
    expect(metrics.visibleFirstScreen).toBeGreaterThan(3);
    expect(metrics.scrollHeight).toBeLessThanOrEqual(Math.floor(baselineHeightPerPost * posts.length * 0.75));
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
    await expect(status).toHaveText(total);

    const filterBtn = page.getByRole("button", { name: /회고/ });
    await filterBtn.click();
    await expect(page).toHaveURL(/\/blog\?tag=/);
    await expect(status).toHaveText(`#회고 · ${tagCount("회고")}편`);

    await page.goBack();
    await expect(page).toHaveURL(/\/blog$/);
    await expect(status).toHaveText(total);

    await page.goto("/blog?tag=__nonexistent__");
    await expect(status).toHaveText("#__nonexistent__ · 0편");
    const resetBtn = page.getByRole("button", { name: "모든 글 보기" });
    await expect(resetBtn).toBeVisible();
    await resetBtn.press("Enter");
    await expect(page.getByRole("button", { name: /^전체/ })).toBeFocused();
    await expect(page).toHaveURL(/\/blog$/);
    await expect(status).toHaveText(total);
  });

  test("header Blog clears the active tag and restores every post", async ({ page }) => {
    await page.goto("/blog");
    const tag = page.getByRole("button", { name: /^#회고 / });
    await tag.click();
    await expect(tag).toHaveAttribute("aria-pressed", "true");
    await page.locator("header").getByRole("link", { name: "Blog", exact: true }).click();
    await expect(page).toHaveURL(/\/blog$/);
    await expect(page.getByRole("status")).toHaveText(total);
    await expect(tag).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator("section[data-year] a")).toHaveCount(posts.length);
  });

  test("matches tag case on reload and shows exact counts", async ({ page }) => {
    await page.goto("/blog?tag=ssafy");
    await page.reload();
    const count = tagCount("SSAFY");
    await expect(page.getByRole("status")).toHaveText(`#SSAFY · ${count}편`);
    await expect(page.locator("section[data-year] a")).toHaveCount(count);
  });

  test("returns focus when a collapsed tag disappears", async ({ page }) => {
    const tag = posts.flatMap(({ data }) => stringList(data.tags)).find((name) => tagCount(name) === 1);
    expect(tag).toBeTruthy();
    await page.goto(`/blog?tag=${tag}`);
    await page.getByRole("button", { name: `#${tag} 1`, exact: true }).press("Enter");
    await expect(page.getByRole("button", { name: /^전체/ })).toBeFocused();
  });

  test("preserves other parameters and hash when switching tags", async ({ page }) => {
    await page.goto("/blog?utm=x&tag=SSAFY#a");
    await page.getByRole("button", { name: /^#회고 / }).click();
    await expect(page).toHaveURL(`/blog?utm=x&tag=${encodeURIComponent("회고")}#a`);
    await page.goBack();
    await expect(page).toHaveURL("/blog?utm=x&tag=SSAFY#a");
    await page.goForward();
    await expect(page.getByRole("status")).toHaveText(`#회고 · ${tagCount("회고")}편`);
  });

  test("shows reading time and post tags", async ({ page }) => {
    await page.goto("/blog");
    const link = page.locator("section[data-year] a").first();
    await expect(link).toContainText(/\d+분 읽기/);
    for (const tag of stringList(postAt(0).data.tags)) await expect(link).toContainText(`#${tag}`);
  });

  test("contains all post links in static HTML without JavaScript", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto("/blog");
    const count = await page.locator("main a[href^='/blog/']").count();
    expect(count).toBe(posts.length);
    await expect(page.locator('nav[aria-label="태그 필터"]')).toBeHidden();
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
    for (const link of await links.all()) {
      const href = await link.getAttribute("href");
      const post = posts.find(({ slug }) => `/blog/${slug}` === href);
      if (!post) throw new Error(`Unknown post: ${href}`);
      const date = formatDate(dateText(post.data.date));
      expect(await link.getAttribute("aria-label")).toContain(date);
    }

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
    await page.goto(`/blog/${postAt(0).slug}`);
    const newestLinks = page.getByRole("navigation", { name: "이전·다음 글" }).getByRole("link");
    await expect(newestLinks).toHaveCount(1);
    await expect(newestLinks.first()).toContainText("이전 글");

    await page.goto(`/blog/${postAt(-1).slug}`);
    const oldestLinks = page.getByRole("navigation", { name: "이전·다음 글" }).getByRole("link");
    await expect(oldestLinks).toHaveCount(1);
    await expect(oldestLinks.first()).toContainText("다음 글");
  });
});
