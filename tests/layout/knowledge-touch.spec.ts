import { expect, test } from "@playwright/test";

test.use({ hasTouch: true, reducedMotion: "reduce" });

for (const { width, height } of [{ width: 320, height: 700 }, { width: 390, height: 844 }]) {
  test(`map controls stay separate at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/knowledge");
    const legend = page.locator("ul").filter({ has: page.getByRole("button", { name: /^Frontend\s*\d/ }) }).first();
    const buttons = legend.getByRole("button");
    await expect(buttons).toHaveCount(8);
    const mapHeight = await page.locator("main > div").last().evaluate(el => el.clientHeight);
    expect(mapHeight).toBeGreaterThanOrEqual(height - 183);
    await expect.soft(page.getByRole("heading", { level: 1 })).toHaveCSS("font-weight", "700");
    await expect.soft(legend).not.toHaveCSS("mask-image", "none");
    expect.soft(await legend.evaluate(el => el.clientHeight)).toBeLessThanOrEqual(52);
    const slider = page.getByRole("slider");
    for (const open of [false, true]) {
      if (open) await buttons.first().tap();
      await expect(slider).toHaveAttribute("aria-orientation", open || width === 320 ? "horizontal" : "vertical");
      expect(await slider.evaluate(el => Math.min(el.clientWidth, el.clientHeight))).toBeGreaterThanOrEqual(44);
      const zoom = page.getByRole("group", { name: "확대·축소" });
      const rect = await zoom.evaluate(el => el.getBoundingClientRect().toJSON());
      expect(await legend.evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(rect.top);
      if (open) {
        const card = page.getByRole("region", { name: "선택한 노드" });
        await expect(card).toBeInViewport({ ratio: 1 });
        expect(await card.evaluate(el => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(rect.bottom);
      }
    }
    for (const button of await buttons.all()) {
      await button.focus();
      await expect(button).toBeInViewport({ ratio: 1 });
      const name = (await button.innerText()).replace(/\s*\d+$/, "").trim();
      await button.press("Enter");
      await expect(page.getByRole("region", { name: "선택한 노드" })).toContainText(name);
    }
  });
}

for (const route of ["tags", "tags/react", "overview"]) {
  test(`${route} touch targets fit at narrow widths`, async ({ page }) => {
    await page.goto(`/knowledge/${route}`);
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      const home = page.getByRole("link", { name: "riverlog 홈" });
      await expect(home).toBeVisible();
      expect.soft(await home.evaluate(el => {
        const box = el.getBoundingClientRect();
        const logo = el.querySelector("svg")?.getBoundingClientRect();
        const controls = el.nextElementSibling?.getBoundingClientRect();
        return box.width >= 44 && box.height >= 44 && logo?.width === 24 && logo.left === (innerWidth < 640 ? 16 : Math.max(24, (innerWidth - 1152) / 2 + 24)) &&
          controls && box.right <= controls.left && controls.right <= innerWidth;
      })).toBe(true);
      const small = await page.locator("main :is(a,button,input):visible").evaluateAll(elements =>
        elements.filter(el => {
          const { width, height } = el.getBoundingClientRect();
          return Math.min(width, height) < 44;
        }).map(el => el.textContent).slice(0, 5));
      expect(small).toEqual([]);
    }
  });
}

test("phone tag preview keeps the chosen tag visible and restores focus", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/knowledge/tags");
  const groups = page.getByRole("group", { name: "미리 볼 태그 고르기" });
  await expect(groups).toHaveCount(2);
  for (const group of await groups.all()) {
    const tag = group.getByRole("button").nth(5);
    await tag.evaluate(el => el.scrollIntoView({ block: "end" }));
    await tag.tap();
    await expect(tag).toHaveAttribute("aria-pressed", "true");
    const close = page.getByRole("button", { name: "미리보기 닫기" });
    await expect(close).toBeInViewport();
    await expect(tag).toBeInViewport({ ratio: 1 });
    expect(await tag.evaluate(el => {
      const r = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.left + r.width / 2, r.bottom - 1));
    })).toBe(true);
    const panel = page.locator("aside");
    expect(await panel.evaluate(el => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(
      await tag.evaluate(el => el.getBoundingClientRect().bottom),
    );
    const url = new URL(page.url());
    expect(url.searchParams.get("tag")).toBeTruthy();
    await close.tap();
    await expect(tag).toBeFocused();
    await expect(page).toHaveURL(url.href);
    await tag.press("Enter");
    await expect(close).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(tag).toBeFocused();
    await expect(panel).toBeHidden();
  }
});

test("category dots follow the first title line even when it wraps", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/knowledge/tags/react");
  await page.evaluate(() => document.fonts.ready);
  const titles = await page.locator("main > ul > li > a").evaluateAll(links => links.map(link => {
    const dot = link.querySelector("[aria-hidden]")?.getBoundingClientRect();
    const title = link.getBoundingClientRect();
    const line = parseFloat(getComputedStyle(link).lineHeight);
    return {
      wraps: title.height >= 2 * line,
      aligned: dot && Math.abs(dot.top + dot.height / 2 - title.top - line / 2) < 1,
    };
  }));
  expect(titles.some(t => t.wraps)).toBe(true);
  expect(titles.every(t => t.aligned)).toBe(true);
});

test("a shared tag URL opens a dismissible preview on phones", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/knowledge/tags?tag=react");
  const preview = page.getByRole("complementary", { name: "#react", exact: true });
  const tag = page.getByRole("button", { name: /^#react\s*\d+$/, pressed: true });
  await expect(preview).toBeInViewport();
  await expect(tag).toBeInViewport({ ratio: 1 });
  await preview.getByRole("button", { name: "미리보기 닫기" }).tap();
  await expect(preview).toBeHidden();
  await expect(tag).toBeFocused();
  await expect(page).toHaveURL(/\?tag=react$/);
  await page.reload();
  await expect(preview).toBeInViewport();
});
