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

test.describe("휴대폰 읽기", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("목차에서 이동한 절을 다시 열면 현재 위치로 표시한다", async ({ page }) => {
    await page.goto(sql);
    const toc = page.getByRole("button", { name: "목차", exact: true });
    const link = page.getByRole("dialog").getByRole("link").nth(2);
    await toc.tap();
    await link.tap();
    await toc.tap();
    await expect(link).toHaveAttribute("aria-current", "location");
    await page.mouse.click(10, 20);
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(toc).toBeFocused();
  });

  test("수치 앞뒤 한글만 같은 크기로 줄인다", async ({ page }) => {
    await page.goto("/portfolio/ssafy");
    const metric = page.locator("dd").filter({ hasText: /^팀장 2회$/ });
    await expect(metric.getByText("팀장", { exact: true })).toHaveCSS("font-size", "19.8px");
    await expect(metric.getByText("회", { exact: true })).toHaveCSS("font-size", "19.8px");
    await expect(page.locator("dd").filter({ hasText: /^최우수상$/ })).toHaveCSS("font-size", "36px");
  });

  test.describe("스크립트 없음", () => {
    test.use({ javaScriptEnabled: false });
    test("동작하지 않는 막대를 숨긴다", async ({ page }) => {
      await page.goto(sql);
      await expect(page.locator('main button[aria-haspopup="dialog"]').first()).toBeHidden();
    });
  });
});

test.describe("작은 화면의 탐색 경로", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("주소로 바로 연 제목과 역방향 초점이 탐색 막대 아래에 보인다", async ({ page }) => {
    await page.goto(sql + "#데이터-타입");
    const heading = page.locator("article :target");
    await expect(heading).toBeInViewport();
    const bar = page.getByRole("button", { name: "목차", exact: true }).locator("..");
    const bottom = await bar.evaluate(el => el.getBoundingClientRect().bottom);
    expect((await heading.boundingBox())?.y).toBeGreaterThanOrEqual(bottom);
    expect(await heading.evaluate(el => parseFloat(getComputedStyle(el).scrollMarginTop))).toBe((await bar.boundingBox())?.height);
    const links = page.locator("article .prose :is(h2,h3) a");
    const previous = links.nth(1);
    await previous.focus();
    await page.keyboard.press("Tab");
    await previous.evaluate(el => scrollBy(0, el.getBoundingClientRect().top - 65));
    await page.keyboard.press("Shift+Tab");
    await expect(previous).toBeFocused();
    expect((await previous.boundingBox())?.y).toBeGreaterThanOrEqual(bottom);
  });

  test("연결만 있거나 탐색할 항목이 없는 노트", async ({ page }) => {
    const buttons = page.locator('main button[aria-haspopup="dialog"]');
    await page.goto("/knowledge/dictionary/algorithm/sorting");
    await expect(buttons).toHaveText(["연결된 노트"]);
    await buttons.tap();
    await expect(page.getByRole("dialog").getByRole("region")).toBeVisible();
    await page.goto("/knowledge/dictionary/algorithm");
    await expect(page.locator("main h1")).toBeVisible();
    await expect(buttons).toHaveCount(0);
  });

  test("블로그 목차의 터치 높이는 44px 이상이다", async ({ page }) => {
    await page.goto("/blog/2024-hoesa-offsite-hugi-raseubegaseu-la-yeohaeng");
    const summary = page.locator("summary").filter({ hasText: "목차" });
    expect((await summary.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  });
});
