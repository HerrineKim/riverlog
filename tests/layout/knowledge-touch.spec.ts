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
    const style = getComputedStyle(link);
    const line = parseFloat(style.lineHeight);
    const padding = parseFloat(style.paddingTop);
    return {
      wraps: title.height - 2 * padding >= 2 * line,
      aligned: dot && Math.abs(dot.top + dot.height / 2 - title.top - padding - line / 2) < 1,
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

for (const width of [320, 390]) {
  test(`trail text lines up with the heading without overlapping targets at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    for (const path of ["tags/react", "dictionary/backend/databases/sql-basics"]) {
      await page.goto(`/knowledge/${path}`);
      await page.evaluate(() => document.fonts.ready);
      const trail = page.getByRole("navigation", { name: "경로" });
      const layout = await trail.evaluate(nav => {
        const links = [...nav.querySelectorAll("a")];
        const first = links[0];
        const heading = nav.closest("main")?.querySelector("h1");
        if (!first || !heading) throw new Error("Missing trail or heading");
        const text = (el: Element) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          return range.getBoundingClientRect();
        };
        const boxes = links.map(link => link.getBoundingClientRect());
        const gaps = links.slice(1).flatMap((link, i) => {
          const separator = link.previousElementSibling;
          const previous = links[i];
          if (!separator || !previous) throw new Error("Missing separator");
          const slash = text(separator);
          const left = text(previous);
          return [text(link).left - slash.right, ...(left.bottom > slash.top ? [slash.left - left.right] : [])];
        });
        return {
          offset: text(first).left - heading.getBoundingClientRect().left,
          gaps,
          separate: boxes.every((box, i) => box.width >= 44 && box.height >= 44 &&
            boxes.slice(i + 1).every(next => next.left >= box.right || next.top >= box.bottom)),
        };
      });
      expect.soft(Math.abs(layout.offset)).toBeLessThan(1);
      expect.soft(layout.separate).toBe(true);
      for (const gap of layout.gaps) expect.soft(Math.abs(gap - 6)).toBeLessThanOrEqual(2);
    }
  });

  test(`tag note summaries stay close to titles at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await page.goto("/knowledge/tags/react");
    await page.evaluate(() => document.fonts.ready);
    const gaps = await page.locator("main > ul > li > a + p").evaluateAll(summaries => summaries.map(summary => {
      const link = summary.previousElementSibling;
      if (!link) throw new Error("Missing note link");
      const range = document.createRange();
      range.selectNodeContents(link);
      const lines = range.getBoundingClientRect();
      return summary.getBoundingClientRect().top - lines.bottom;
    }));
    expect(gaps.length).toBeGreaterThan(0);
    expect(Math.max(...gaps)).toBeLessThanOrEqual(10);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(4);
  });

  test(`history restores only explicit tag previews at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await page.goto("/knowledge/tags");
    const group = page.getByRole("group", { name: "미리 볼 태그 고르기" }).first();
    await group.getByRole("button").first().tap();
    const preview = page.locator("aside");
    await expect(preview).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("navigation", { name: "지식 창고 보기" }).getByRole("link", { name: "태그" }).click();
    await expect(page).toHaveURL(/\/knowledge\/tags$/);
    await page.evaluate(() => history.pushState(null, "", "?tag=react"));
    await expect(preview.getByRole("heading", { name: "#react" })).toBeVisible();
    await page.evaluate(() => history.pushState(null, "", "?tag=backend"));
    await expect(preview.getByRole("heading", { name: "#backend" })).toBeVisible();
    await expect(group.getByRole("button", { name: /^#backend\s*\d+/ })).toBeInViewport({ ratio: 1 });
    await page.goBack();
    await expect(preview.getByRole("heading", { name: "#react" })).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/\/knowledge\/tags$/);
    await expect(preview).toBeHidden();
    await page.goForward();
    await expect(preview.getByRole("heading", { name: "#react" })).toBeVisible();
  });
}

test("clearing a shared search keeps the input focused and the tag selected", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/knowledge/tags?tag=react&q=react");
  const search = page.getByRole("searchbox");
  await expect(search).toHaveValue("react");
  await expect(page.getByRole("group", { name: "미리 볼 태그 고르기" })).toHaveCount(0);
  await search.clear();
  await expect(page).toHaveURL(/\?tag=react$/);
  await expect(page.getByRole("button", { name: /^#react\s*\d+$/, pressed: true })).toBeVisible();
  await expect(search).toBeFocused();
  await expect(page.locator("aside")).toBeHidden();
});

test("retyping a tag search does not reopen a dismissed preview or move the page", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/knowledge/tags?tag=react");
  await page.getByRole("button", { name: "미리보기 닫기" }).tap();
  const search = page.getByRole("searchbox");
  await search.tap();
  await page.keyboard.type("no");
  const groups = page.getByRole("group", { name: "미리 볼 태그 고르기" });
  await expect(groups).toHaveCount(0);
  const position = await page.evaluate(() => scrollY);
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Backspace");
  await expect(groups).toHaveCount(2);
  await expect.soft(search).toBeFocused();
  expect.soft(await page.evaluate(() => scrollY)).toBe(position);
  await expect.soft(page.locator("aside")).toBeHidden();
  await page.keyboard.type("css");
  await expect(search).toHaveValue("css");
  await expect(page).toHaveURL(/tag=react&q=css$/);
});

for (const suffix of ["", "?tag=nonexistent_tag_xyz"]) {
  test(`mobile tags have no implicit selection at /knowledge/tags${suffix}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const response = await page.goto("/knowledge/tags" + suffix);
    expect.soft((await response?.text())?.includes('aria-pressed="true"')).toBe(false);
    const first = page.getByRole("group").first().getByRole("button").first();
    await expect(first).toHaveAttribute("aria-pressed", "false");
    await expect(first).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(page.locator("main p[aria-live]")).toBeEmpty();
    await expect(page.locator("aside")).toBeHidden();
    await page.setViewportSize({ width: 1024, height: 844 });
    await expect(first).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("aside h2")).toHaveText("#frontend");
  });
}

test("outside dismissal survives a tablet width change", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 844 });
  await page.goto("/knowledge/tags?tag=react");
  const preview = page.locator("aside");
  await expect(preview).toBeVisible();
  const search = page.getByRole("searchbox");
  await search.tap();
  await expect(preview).toBeHidden();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.setViewportSize({ width: 1024, height: 844 });
  await expect(preview).toBeVisible();
  await page.setViewportSize({ width: 900, height: 844 });
  await expect(preview).toHaveAttribute("popover", "auto");
  await expect(preview).toBeHidden();
  await expect(search).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("landscape map controls clear the selected card", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto("/knowledge");
  const first = page.getByRole("button", { name: /^Frontend\s*\d/ });
  await first.tap();
  const card = page.getByRole("region", { name: "선택한 노드" });
  await expect(card).toBeVisible();
  const zoom = page.getByRole("group", { name: "확대·축소" });
  const legend = page.locator("ul").filter({ has: first }).first();
  const box = await card.evaluate(el => el.getBoundingClientRect().toJSON());
  const bar = await zoom.evaluate(el => el.getBoundingClientRect().toJSON());
  const row = await legend.evaluate(el => el.getBoundingClientRect().toJSON());
  expect(box.right).toBeLessThanOrEqual(Math.min(row.left, bar.left));
  expect(row.bottom).toBeLessThanOrEqual(bar.top);
});
