import { expect, test, type BrowserContext, type Locator, type Page } from "@playwright/test";

const pagerCases = [
  { path: "/knowledge/dictionary/devops/kubernetes/kubernetes-request-path", cards: 2 },
  { path: "/knowledge/dictionary/devops/kubernetes/kubernetes-workloads", cards: 2 },
  { path: "/knowledge/dictionary/devops/kubernetes/kubernetes-security", cards: 2 },
  { path: "/knowledge/dictionary/frontend/web/html-links-navigation", cards: 2 },
  { path: "/knowledge/dictionary/backend/web-basics/api-security", cards: 2 },
  { path: "/knowledge/dictionary/computer-science/programming-languages/python-internals", cards: 1 },
  { path: "/knowledge/dictionary/devops/delivery/twelve-factor-app", cards: 1 },
];
const widths = [320, 390, 768, 1440];
const blog = "/blog/2023nyeon-hoego";
const mapUrl = "/knowledge?node=backend%2Fdatabases%2Fsql-basics";
const longTitleUrl = "/knowledge?node=devops%2Foperations%2Fdeveloper-targeted-social-engineering";

async function disableWebGL(context: BrowserContext) {
  await context.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: Parameters<typeof getContext>) {
      return args[0] === "webgl2" ? null : getContext.apply(this, args);
    } as typeof getContext;
  });
}

async function rendered(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() =>
    [...document.querySelectorAll("figure.mermaid-diagram")].every((figure) => figure.hasAttribute("data-rendered")),
  );
}

async function resizeAndSettle(page: Page, width: number, height: number, selectors: string[]) {
  await page.setViewportSize({ width, height });
  await page.evaluate(async ({ width, height, selectors }) => {
    const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    let previous = "";
    let stableFrames = 0;
    const deadline = performance.now() + 10_000;
    while (performance.now() < deadline) {
      await frame();
      const elements = selectors.flatMap((selector) => [...document.querySelectorAll(selector)]);
      const snapshot = JSON.stringify({
        viewport: [innerWidth, innerHeight],
        document: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
        elements: elements.map((element) => {
          const box = element.getBoundingClientRect();
          return [box.left, box.top, box.right, box.bottom, box.width, box.height];
        }),
      });
      stableFrames = innerWidth === width && innerHeight === height && snapshot === previous ? stableFrames + 1 : 0;
      if (stableFrames >= 3) return;
      previous = snapshot;
    }
    throw new Error(`Layout did not settle at ${width}x${height}`);
  }, { width, height, selectors });
}

async function expectOnScreen(page: Page, label: string) {
  const card = page.getByRole("region", { name: "선택한 노드" });
  const height = page.viewportSize()!.height;
  for (const [name, target] of [["card", card], ["note link", card.locator(".sticky").getByRole("link")], ["zoom", page.getByRole("group", { name: "확대·축소" })]] as const) {
    const box = await target.boundingBox();
    expect(box, `${label}: ${name} is present`).not.toBeNull();
    expect.soft(box!.y, `${label}: ${name} top ${JSON.stringify(box)}`).toBeGreaterThanOrEqual(57);
    expect.soft(box!.y + box!.height, `${label}: ${name} bottom ${JSON.stringify(box)}`).toBeLessThanOrEqual(height);
  }
}

async function visibleInCard(text: Locator) {
  return text.evaluate((element) => {
    const card = element.closest('[role="region"]')!;
    const box = card.getBoundingClientRect();
    const actions = card.querySelector(".sticky")!.getBoundingClientRect();
    const { top, bottom } = element.getBoundingClientRect();
    return Math.max(0, Math.min(bottom, box.bottom, actions.top) - Math.max(top, box.top));
  });
}

for (const entry of [...pagerCases, { path: blog, cards: 0 }]) {
  const { path, cards: expectedCards } = entry;
  test(`${path} fits each viewport`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status(), `${path} response`).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    if (expectedCards > 0) {
      const links = page.getByRole("navigation", { name: "이전·다음 항목" }).getByRole("link");
      await expect(links).toHaveCount(expectedCards);
    }
    const cdp = expectedCards > 0 ? await page.context().newCDPSession(page) : null;
    await rendered(page);
    let maxLines = 0;
    for (const width of widths) {
      await test.step(`${width}x900`, async () => {
        await resizeAndSettle(page, width, 900, ["main", "h1", "nav[aria-label='이전·다음 항목']"]);
        if (expectedCards > 0) {
          const cards = page.getByRole("navigation", { name: "이전·다음 항목" }).getByRole("link");
          await expect(cards).toHaveCount(expectedCards);
          const metrics = await cards.evaluateAll((elements) =>
            elements.map((card) => {
              const title = card.querySelector(":scope > span:last-child")!;
              const style = getComputedStyle(title);
              const lineHeight = parseFloat(style.lineHeight);
              const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
              const nodes: { node: Text; start: number; end: number }[] = [];
              let fullText = "";
              for (let current = walker.nextNode() as Text | null; current; current = walker.nextNode() as Text | null) {
                nodes.push({ node: current, start: fullText.length, end: fullText.length + current.data.length });
                fullText += current.data;
              }
              const brokenWords: string[] = [];
              for (const match of fullText.matchAll(/[A-Za-z0-9]+/g)) {
                const start = match.index!;
                const end = start + match[0].length;
                const first = nodes.find((n) => start >= n.start && start < n.end)!;
                const last = nodes.find((n) => end > n.start && end <= n.end)!;
                const range = document.createRange();
                range.setStart(first.node, start - first.start);
                range.setEnd(last.node, end - last.start);
                const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
                const lineTops: number[] = [];
                for (const rect of rects) {
                  if (!lineTops.some((top) => Math.abs(top - rect.top) < 2)) lineTops.push(rect.top);
                }
                const wordWidth = rects.reduce((sum, rect) => sum + rect.width, 0);
                if (lineTops.length > 1 && wordWidth <= title.clientWidth) {
                  brokenWords.push(match[0]);
                }
              }
              const titleText = title.textContent ?? "";
              const dirText = card.querySelector(":scope > span:first-child")?.textContent?.replace(/[←→\s]/g, "") ?? "";
              return {
                cardHeight: card.getBoundingClientRect().height,
                clipped: title.scrollWidth > title.clientWidth || title.scrollHeight > title.clientHeight,
                leading: lineHeight / parseFloat(style.fontSize),
                lines: Math.round(title.getBoundingClientRect().height / lineHeight),
                brokenWords,
                accessibleName: `${dirText} ${titleText}`,
                noZeroWidth: !/[\u200B-\u200D\uFEFF]/.test(titleText),
              };
            }),
          );
          const { nodes } = await cdp!.send("Accessibility.getFullAXTree");
          const byId = new Map(nodes.map((node) => [node.nodeId, node]));
          const nav = nodes.find((node) => node.role?.value === "navigation" && node.name?.value === "이전·다음 항목");
          const axNames: string[] = [];
          const collectLinks = (id: string) => {
            const node = byId.get(id);
            if (!node) return;
            if (node.role?.value === "link") {
              axNames.push(node.name?.value ?? "");
              return;
            }
            for (const childId of node.childIds ?? []) collectLinks(childId);
          };
          if (nav) collectLinks(nav.nodeId);
          for (const [index, item] of metrics.entries()) {
            maxLines = Math.max(maxLines, item.lines);
            expect.soft(item.clipped, `${path} at ${width}px: full pager title`).toBe(false);
            expect.soft(item.leading, `${path} at ${width}px: pager line height`).toBeGreaterThanOrEqual(1.4);
            expect.soft(item.lines, `${path} at ${width}px: pager title lines`).toBeLessThanOrEqual(4);
            expect.soft(item.brokenWords, `${path} at ${width}px: mid-word break`).toEqual([]);
            expect.soft(item.noZeroWidth, `${path} at ${width}px: zero-width character in title`).toBe(true);
            expect.soft(axNames[index], `${path} at ${width}px: pager accessible name`).toBe(item.accessibleName);
          }
          if (width >= 768 && metrics.length === 2) {
            const [first, second] = metrics;
            expect.soft(first?.cardHeight, `${path} at ${width}px: equal pager card height`).toBe(second?.cardHeight);
          }
        }
        const { scrollWidth, clientWidth } = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
        }));
        expect.soft(scrollWidth, `${path} ${width}x900: document ${scrollWidth}px exceeds viewport ${clientWidth}px by ${scrollWidth - clientWidth}px`).toBeLessThanOrEqual(clientWidth);
      });
    }
    if (expectedCards > 0) {
      expect(maxLines, `${path} needs at least one wrapped pager title`).toBeGreaterThanOrEqual(2);
    }
  });
}

const mapCases = [
  { width: 320, height: 844 }, { width: 390, height: 844 },
  { width: 640, height: 339 }, { width: 640, height: 340 }, { width: 844, height: 340 }, { width: 740, height: 360 }, { width: 667, height: 375 }, { width: 844, height: 390 },
  { width: 639, height: 672 }, { width: 639, height: 673 },
  { width: 640, height: 256 }, { width: 640, height: 400 }, { width: 1440, height: 400 }, { width: 640, height: 576 }, { width: 640, height: 577 },
  { width: 640, height: 624 }, { width: 640, height: 625 }, { width: 640, height: 672 }, { width: 640, height: 673 },
  { width: 847, height: 672 }, { width: 848, height: 672 }, { width: 849, height: 672 },
  { width: 640, height: 800 }, { width: 768, height: 800 }, { width: 1440, height: 900 },
  { width: 640, height: 339, touch: true }, { width: 640, height: 340, touch: true }, { width: 844, height: 340, touch: true }, { width: 740, height: 360, touch: true }, { width: 667, height: 375, touch: true }, { width: 844, height: 390, touch: true },
  { width: 640, height: 256, touch: true }, { width: 640, height: 400, touch: true }, { width: 1440, height: 400, touch: true }, { width: 640, height: 616, touch: true }, { width: 640, height: 617, touch: true },
  { width: 640, height: 672, touch: true }, { width: 640, height: 673, touch: true }, { width: 640, height: 800, touch: true },
  { width: 640, height: 736, touch: true }, { width: 640, height: 737, touch: true },
  { width: 848, height: 736, touch: true }, { width: 849, height: 736, touch: true },
];

async function checkMap(page: Page, width: number, height: number, touch: boolean) {
  const card = page.getByRole("region", { name: "선택한 노드" });
  const zoom = page.getByRole("group", { name: "확대·축소" });
  const firstCategory = page.getByRole("button", { name: /^Frontend\s*\d/ });
  await expect(card).toBeVisible();
  await expect(card.getByRole("link", { name: /노트 열기/ })).toBeVisible();
  await expect(zoom).toBeVisible();
  await expect(firstCategory).toBeAttached();
  await resizeAndSettle(page, width, height, [
    '[role="region"][aria-label="선택한 노드"]', '[role="group"][aria-label="확대·축소"]', "ul:has(> li > button)",
  ]);
  const geometry = await page.evaluate(() => {
    const card = document.querySelector('[role="region"][aria-label="선택한 노드"]');
    const zoom = document.querySelector('[role="group"][aria-label="확대·축소"]');
    const first = [...document.querySelectorAll("button")].find((button) => button.textContent?.startsWith("Frontend"));
    const legend = first?.closest("ul");
    const search = document.querySelector('input[type="search"]');
    const main = document.querySelector("main");
    if (!card || !zoom || !legend || !search || !main) throw new Error("Card, zoom, search, main or category legend is missing");
    const rect = (element: Element) => {
      const { left, top, right, bottom, width, height } = element.getBoundingClientRect();
      return { left, top, right, bottom, width, height };
    };
    const cardRect = rect(card);
    const zoomRect = rect(zoom);
    const legendRect = rect(legend);
    const buttons = [...legend.querySelectorAll("button")].map((button) => {
      const box = rect(button);
      return {
        name: button.textContent,
        box,
        visible: {
          left: Math.max(box.left, legendRect.left, 0),
          right: Math.min(box.right, legendRect.right, innerWidth),
          top: box.top,
          bottom: box.bottom,
        },
      };
    });
    return { card: cardRect, zoom: zoomRect, legend: legendRect, search: rect(search), main: rect(main), buttons };
  });
  const label = `/knowledge ${width}x${height} ${touch ? "touch" : "mouse"}`;
  for (const [name, box] of [["card", geometry.card], ["zoom", geometry.zoom], ["legend", geometry.legend]] as const) {
    expect.soft(box.width * box.height, `${label}: ${name} has zero size: ${JSON.stringify(box)}`).toBeGreaterThan(0);
  }
  expect.soft(geometry.buttons.length, `${label}: no category buttons`).toBeGreaterThan(0);
  const overlaps = (a: { left: number; right: number; top: number; bottom: number }, b: { left: number; right: number; top: number; bottom: number }) =>
    a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  expect.soft(overlaps(geometry.card, geometry.zoom), `${label}: card ${JSON.stringify(geometry.card)} overlaps zoom ${JSON.stringify(geometry.zoom)}`).toBe(false);
  expect.soft(overlaps(geometry.card, geometry.search), `${label}: card ${JSON.stringify(geometry.card)} overlaps search ${JSON.stringify(geometry.search)}`).toBe(false);
  expect.soft(overlaps(geometry.search, geometry.zoom), `${label}: search ${JSON.stringify(geometry.search)} overlaps zoom ${JSON.stringify(geometry.zoom)}`).toBe(false);
  expect.soft(geometry.card.top, `${label}: card ${JSON.stringify(geometry.card)} extends above main ${JSON.stringify(geometry.main)}`).toBeGreaterThanOrEqual(geometry.main.top);
  expect.soft(geometry.card.bottom, `${label}: card ${JSON.stringify(geometry.card)} extends below main ${JSON.stringify(geometry.main)}`).toBeLessThanOrEqual(geometry.main.bottom);
  const visible = geometry.buttons.filter(({ visible }) => visible.left < visible.right && visible.top < visible.bottom);
  expect.soft(visible.length, `${label}: no visible category buttons`).toBeGreaterThan(0);
  for (const button of visible) {
    for (const [name, box] of [["card", geometry.card], ["zoom", geometry.zoom], ["search", geometry.search]] as const) {
      expect.soft(overlaps(button.visible, box), `${label}: ${button.name} visible ${JSON.stringify(button.visible)} overlaps ${name} ${JSON.stringify(box)}`).toBe(false);
    }
  }
  if (width === 640 && height === 800) {
    await expect(page.getByRole("slider", { name: "확대·축소" })).toHaveAttribute("aria-orientation", "vertical");
  }
}

for (const touch of [false, true]) {
  test(`/knowledge ${touch ? "touch" : "mouse"} closed zoom clears the map hint`, async ({ browser }) => {
    test.setTimeout(120_000);
    const context = await browser.newContext({ hasTouch: touch });
    await disableWebGL(context);
    const page = await context.newPage();
    try {
      await page.goto("/knowledge");
      await rendered(page);
      const zoom = page.getByRole("group", { name: "확대·축소" });
      const hint = page.getByText("노트 간 링크", { exact: false });
      await expect(zoom).toBeVisible();
      await expect(hint).toBeVisible();
      for (const width of [320, 390, 568, 639]) {
        for (const height of [256, 320, 360, 400, 553, 640, 672]) {
          await resizeAndSettle(page, width, height, ['[role="group"][aria-label="확대·축소"]']);
          const [bar, legend] = await Promise.all([zoom.boundingBox(), hint.boundingBox()]);
          expect(bar).not.toBeNull();
          expect(legend).not.toBeNull();
          const overlap = bar!.x < legend!.x + legend!.width && bar!.x + bar!.width > legend!.x && bar!.y < legend!.y + legend!.height && bar!.y + bar!.height > legend!.y;
          expect.soft(overlap, `${width}x${height} ${touch ? "touch" : "mouse"}: zoom ${JSON.stringify(bar)} overlaps hint ${JSON.stringify(legend)}`).toBe(false);
        }
      }
    } finally {
      await context.close();
    }
  });

  if (touch) {
    test("/knowledge touch closed zoom clears the category buttons", async ({ browser }) => {
      const context = await browser.newContext({ hasTouch: true });
      await disableWebGL(context);
      const page = await context.newPage();
      try {
        await page.goto("/knowledge");
        await rendered(page);
        const zoom = page.getByRole("group", { name: "확대·축소" });
        await expect(zoom).toBeVisible();
        for (const { width, height } of [{ width: 390, height: 673 }, { width: 390, height: 716 }, { width: 640, height: 256 }]) {
          await resizeAndSettle(page, width, height, ['[role="group"][aria-label="확대·축소"]', "ul:has(> li > button)"]);
          await page.evaluate(() => window.scrollTo(0, 0));
          const bar = (await zoom.boundingBox())!;
          const buttons = await page.locator("ul:has(> li > button) button").evaluateAll((elements) => elements.map((element) => {
            const { left, right, top, bottom } = element.getBoundingClientRect();
            const list = element.closest("ul")!.getBoundingClientRect();
            return { name: element.textContent, left: Math.max(left, list.left), right: Math.min(right, list.right), top, bottom };
          }));
          expect(buttons.length, `${width}x${height}: category buttons`).toBeGreaterThan(0);
          const overlapping = buttons.filter((button) =>
            button.left < button.right && button.left < bar.x + bar.width && button.right > bar.x && button.top < bar.y + bar.height && button.bottom > bar.y);
          expect.soft(overlapping, `${width}x${height}: zoom ${JSON.stringify(bar)} overlaps category buttons`).toEqual([]);
          expect.soft(bar.y + bar.height, `${width}x${height}: zoom bottom`).toBeLessThanOrEqual(height);
        }
      } finally {
        await context.close();
      }
    });
  }

  test(`/knowledge ${touch ? "touch" : "mouse"} landscape zoom is initially visible`, async ({ browser }) => {
    const context = await browser.newContext({ hasTouch: touch });
    await disableWebGL(context);
    const page = await context.newPage();
    try {
      for (const selected of [false, true]) {
        for (const { width, height } of touch ? [{ width: 844, height: 390 }, { width: 667, height: 375 }, { width: 740, height: 360 }, { width: 844, height: 340 }, ...(!selected ? [{ width: 640, height: 256 }] : [])] : [{ width: 1024, height: 400 }, ...(!selected ? [{ width: 640, height: 256 }] : [])]) {
          await page.setViewportSize({ width, height });
          await page.goto(selected ? mapUrl : "/knowledge");
          await rendered(page);
          await expect(page.getByRole("group", { name: "확대·축소" })).toBeVisible();
          await resizeAndSettle(page, width, height, ['[role="group"][aria-label="확대·축소"]']);
          const bar = await page.getByRole("group", { name: "확대·축소" }).boundingBox();
          expect(bar).not.toBeNull();
          expect.soft(bar!.y, `${width}x${height} ${touch ? "touch" : "mouse"} ${selected ? "open" : "closed"}: zoom top`).toBeGreaterThanOrEqual(57);
          expect.soft(bar!.y + bar!.height, `${width}x${height} ${touch ? "touch" : "mouse"} ${selected ? "open" : "closed"}: zoom bottom ${JSON.stringify(bar)}`).toBeLessThanOrEqual(height);
        }
      }
    } finally {
      await context.close();
    }
  });

  test(`/knowledge ${touch ? "touch" : "mouse"} short landscape cards remain readable and actionable`, async ({ browser }) => {
    const context = await browser.newContext({ hasTouch: touch });
    await disableWebGL(context);
    const page = await context.newPage();
    try {
      await page.goto(mapUrl);
      await rendered(page);
      const card = page.getByRole("region", { name: "선택한 노드" });
      const summary = card.locator("p.text-sm.leading-relaxed");
      for (const { width, height } of [{ width: 640, height: 339 }, { width: 640, height: 340 }, { width: 740, height: 360 }, { width: 844, height: 340 }, { width: 640, height: 383 }, { width: 640, height: 384 }]) {
        await resizeAndSettle(page, width, height, ['[role="region"][aria-label="선택한 노드"]']);
        const readable = await visibleInCard(summary);
        expect.soft(readable, `${width}x${height}: card summary visible height`).toBeGreaterThanOrEqual(20);
        const scroll = await card.evaluate((element) => {
          element.scrollTop = element.scrollHeight;
          return { top: element.scrollTop, max: element.scrollHeight - element.clientHeight };
        });
        expect.soft(scroll.max, `${width}x${height}: card scroll range`).toBeGreaterThan(0);
        expect.soft(scroll.top, `${width}x${height}: card scroll end`).toBe(scroll.max);
        const note = card.getByRole("link", { name: /노트 열기/ });
        await expect(note).toBeVisible();
        await note.evaluate((element) => element.addEventListener("click", (event) => event.preventDefault(), { once: true }));
        await note.click();
        await card.getByRole("button", { name: "지도 전체 보기" }).click();
        await expect(card).toHaveCount(0);
        await page.goto(mapUrl);
        await expect(card).toBeVisible();
      }
    } finally {
      await context.close();
    }
  });

  test(`/knowledge ${touch ? "touch" : "mouse"} opening a card on a short wide screen shows card, note and zoom`, async ({ browser }) => {
    const context = await browser.newContext({ hasTouch: touch });
    await disableWebGL(context);
    const page = await context.newPage();
    try {
      const card = page.getByRole("region", { name: "선택한 노드" });
      for (const { width, height } of [{ width: 640, height: 256 }, { width: 667, height: 331 }, { width: 640, height: 383 }, { width: 640, height: 384 }]) {
        for (const from of ["link", "category"]) {
          await page.setViewportSize({ width, height });
          await page.goto(from === "link" ? mapUrl : "/knowledge");
          await rendered(page);
          if (from === "category") {
            const category = page.getByRole("button", { name: /^Frontend\s*\d/ });
            await (touch ? category.tap() : category.click());
          }
          await expect(card).toBeVisible();
          await resizeAndSettle(page, width, height, ['[role="region"][aria-label="선택한 노드"]', '[role="group"][aria-label="확대·축소"]']);
          const label = `${width}x${height} ${touch ? "touch" : "mouse"} from ${from}`;
          await expectOnScreen(page, label);
          const title = card.locator("p.text-lg");
          expect.soft(await visibleInCard(title), `${label}: visible title height`).toBe((await title.boundingBox())!.height);
          expect.soft(await visibleInCard(card.locator("p.text-sm.leading-relaxed")), `${label}: visible summary height`).toBeGreaterThanOrEqual(20);
          await page.keyboard.press("Escape");
          await expect(card).toHaveCount(0);
          const range = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
          expect.soft(range, `${label}: page scroll range after closing`).toBeLessThanOrEqual(touch && height === 256 ? 15 : 1);
        }
      }
    } finally {
      await context.close();
    }
  });

  test(`/knowledge ${touch ? "touch" : "mouse"} newly opened compact card stays in view with zoom and note`, async ({ browser }) => {
    const context = await browser.newContext({ hasTouch: touch });
    await disableWebGL(context);
    const page = await context.newPage();
    try {
      const card = page.getByRole("region", { name: "선택한 노드" });
      const title = card.locator("p.text-lg");
      const summary = card.locator("p.text-sm.leading-relaxed");
      for (const { width, height } of [{ width: 568, height: 320 }, ...[320, 390, 568].flatMap((width) => [{ width, height: 256 }, { width, height: 296 }]),
        ...(touch ? [301, 314, 315] : [289, 302, 303]).map((height) => ({ width: 390, height }))]) {
        await page.setViewportSize({ width, height });
        await page.goto(mapUrl);
        await rendered(page);
        await expect(card).toBeVisible();
        await resizeAndSettle(page, width, height, ['[role="region"][aria-label="선택한 노드"]', '[role="group"][aria-label="확대·축소"]']);
        const label = `${width}x${height} ${touch ? "touch" : "mouse"}`;
        await expectOnScreen(page, label);
        await expect.soft(card, `${label}: path stays in the card`).toContainText("Backend › Databases");
        expect.soft(await visibleInCard(title), `${label}: visible title height`).toBe((await title.boundingBox())!.height);
        expect.soft(await visibleInCard(summary), `${label}: visible summary height`).toBeGreaterThanOrEqual(20);
      }
      for (const height of touch ? [256, 273] : [256, 261]) {
        await page.setViewportSize({ width: 320, height });
        await page.goto(longTitleUrl);
        await rendered(page);
        await expect(card).toBeVisible();
        await resizeAndSettle(page, 320, height, ['[role="region"][aria-label="선택한 노드"]', '[role="group"][aria-label="확대·축소"]']);
        const label = `320x${height} ${touch ? "touch" : "mouse"} two-line title`;
        await expectOnScreen(page, label);
        const titleHeight = (await title.boundingBox())!.height;
        expect.soft(titleHeight, `${label}: title height`).toBe(56);
        expect.soft(await visibleInCard(title), `${label}: visible title height`).toBe(titleHeight);
        if (height > 256) expect.soft(await visibleInCard(summary), `${label}: visible summary height`).toBeGreaterThanOrEqual(20);
        await summary.evaluate((element) => {
          const region = element.closest('[role="region"]')!;
          region.scrollTop += element.getBoundingClientRect().top - region.getBoundingClientRect().top - 1;
        });
        expect.soft(await visibleInCard(summary), `${label}: summary height after scrolling the card`).toBeCloseTo((await summary.boundingBox())!.height, 1);
      }
      if (touch) {
        await page.setViewportSize({ width: 375, height: 553 });
        await page.reload();
        await expect(card).toBeVisible();
        const box = await card.boundingBox();
        expect(box).not.toBeNull();
        expect.soft(box!.y, "375x553 touch: card top compared with main").toBeGreaterThanOrEqual(57);
        expect.soft(box!.y + box!.height, `375x553 touch: card bottom ${JSON.stringify(box)}`).toBeLessThanOrEqual(553);
      }
    } finally {
      await context.close();
    }
  });

  test(`/knowledge ${touch ? "touch" : "mouse"} open card follows a width change but not a height change`, async ({ browser }) => {
    const context = await browser.newContext({ hasTouch: touch });
    await disableWebGL(context);
    const page = await context.newPage();
    try {
      const input = touch ? "touch" : "mouse";
      const targets = ['[role="region"][aria-label="선택한 노드"]', '[role="group"][aria-label="확대·축소"]'];
      for (const { from, to } of [
        { from: { width: 844, height: 390 }, to: { width: 640, height: 256 } },
        { from: { width: 320, height: 568 }, to: { width: 568, height: 320 } },
      ]) {
        await page.setViewportSize(from);
        await page.goto(mapUrl);
        await rendered(page);
        await expect(page.getByRole("region", { name: "선택한 노드" })).toBeVisible();
        await resizeAndSettle(page, to.width, to.height, targets);
        await expectOnScreen(page, `${from.width}x${from.height} to ${to.width}x${to.height} ${input}`);
      }
      await page.setViewportSize({ width: 844, height: 390 });
      await page.goto(mapUrl);
      await rendered(page);
      await expect(page.getByRole("region", { name: "선택한 노드" })).toBeVisible();
      for (const height of [300, 390, 340]) {
        await resizeAndSettle(page, 844, height, targets);
        expect.soft(await page.evaluate(() => scrollY), `844x${height} ${input}: page scroll after a height change`).toBe(0);
      }
      await resizeAndSettle(page, 740, 340, targets);
      await expectOnScreen(page, `844x340 to 740x340 ${input}`);
    } finally {
      await context.close();
    }
  });

  test(`/knowledge ${touch ? "touch" : "mouse"} has no overlapping controls`, async ({ browser }) => {
    const context = await browser.newContext({ hasTouch: touch });
    await disableWebGL(context);
    const page = await context.newPage();
    try {
      await page.goto(mapUrl);
      await rendered(page);
      for (const { width, height } of mapCases.filter((entry) => !!entry.touch === touch)) {
        await test.step(`${width}x${height}`, () => checkMap(page, width, height, touch));
      }
    } finally {
      await context.close();
    }
  });

  test(`/knowledge ${touch ? "touch" : "mouse"} 3D map has no overlapping controls`, async ({ browser }) => {
    const context = await browser.newContext({ hasTouch: touch, viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    try {
      await page.goto(mapUrl);
      await rendered(page);
      await expect(page.getByText("3D 마인드맵을 그릴 수 없어요", { exact: false })).toHaveCount(0);
      await expect(page.locator("canvas")).toBeVisible();
      await checkMap(page, 390, 844, touch);
    } finally {
      await context.close();
    }
  });

  test(`/knowledge ${touch ? "touch" : "mouse"} low-screen controls remain usable`, async ({ browser }) => {
    test.setTimeout(90_000);
    const context = await browser.newContext({ hasTouch: touch, viewport: { width: 320, height: 256 } });
    await disableWebGL(context);
    const page = await context.newPage();
    try {
      await page.goto(mapUrl);
      await rendered(page);
      const card = page.getByRole("region", { name: "선택한 노드" });
      const zoom = page.getByRole("group", { name: "확대·축소" });
      await expect(card).toBeVisible();
      const initialZoom = await zoom.boundingBox();
      expect(initialZoom, "open zoom is present").not.toBeNull();
      expect.soft(initialZoom!.y, `320x256 ${touch ? "touch" : "mouse"}: open zoom must clear header after automatic scroll`).toBeGreaterThanOrEqual(57);
      expect.soft(initialZoom!.y + initialZoom!.height, `320x256 ${touch ? "touch" : "mouse"}: open zoom bottom`).toBeLessThanOrEqual(256);
      for (const { width, height } of [{ width: 320, height: 256 }, { width: 568, height: 320 }]) {
        await test.step(`${width}x${height} open`, async () => {
          await checkMap(page, width, height, touch);
          await checkZoomControls(page, width, height, touch, true);
        });
      }
      await resizeAndSettle(page, 640, 400, ['[role="region"][aria-label="선택한 노드"]']);
      const body = card.locator("p.text-sm.leading-relaxed");
      const readable = await visibleInCard(body);
      expect(readable, "card summary must show at least one line").toBeGreaterThanOrEqual(20);
      const scroll = await card.evaluate((element) => {
        element.scrollTop = element.scrollHeight;
        return { top: element.scrollTop, max: element.scrollHeight - element.clientHeight };
      });
      expect(scroll.max, "short card has scrollable contents").toBeGreaterThan(0);
      expect(scroll.top, "card contents can be scrolled to the end").toBe(scroll.max);
      const note = card.getByRole("link", { name: /노트 열기/ });
      await expect(note).toBeVisible();
      await note.evaluate((element) => element.addEventListener("click", (event) => event.preventDefault(), { once: true }));
      await note.click();
      await expect(card.getByRole("button", { name: "지도 전체 보기" })).toBeVisible();
      await card.getByRole("button", { name: "지도 전체 보기" }).click();
      await expect(card).toHaveCount(0);
      for (const { width, height } of [{ width: 320, height: 256 }, { width: 568, height: 320 }]) {
        await test.step(`${width}x${height} closed`, async () => {
          await resizeAndSettle(page, width, height, ['[role="group"][aria-label="확대·축소"]']);
          if (width === 568) {
            await page.evaluate(() => window.scrollTo(0, 0));
            const initial = await zoom.boundingBox();
            expect(initial, `${width}x${height}: zoom is present`).not.toBeNull();
            expect.soft(initial!.y, `${width}x${height} ${touch ? "touch" : "mouse"}: initial zoom top`).toBeGreaterThanOrEqual(57);
            expect.soft(initial!.y + initial!.height, `${width}x${height} ${touch ? "touch" : "mouse"}: initial zoom bottom`).toBeLessThanOrEqual(height);
          }
          await checkZoomControls(page, width, height, touch, false);
        });
      }
      await expect(zoom).toBeVisible();
    } finally {
      await context.close();
    }
  });
}

async function checkZoomControls(page: Page, width: number, height: number, touch: boolean, selected: boolean) {
  const zoom = page.getByRole("group", { name: "확대·축소" });
  const label = `${width}x${height} ${touch ? "touch" : "mouse"} ${selected ? "open" : "closed"}`;
  await zoom.evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));
  const geometry = await zoom.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const ancestors: { top: number; bottom: number }[] = [];
    for (let parent = element.parentElement; parent; parent = parent.parentElement) {
      const overflow = getComputedStyle(parent).overflowY;
      if (overflow === "hidden" || overflow === "clip") {
        const rect = parent.getBoundingClientRect();
        ancestors.push({ top: rect.top, bottom: rect.bottom });
      }
    }
    return {
      box: { left: box.left, right: box.right, top: box.top, bottom: box.bottom },
      ancestors,
      controls: [...element.querySelectorAll("button,input")].map((control) => {
        const rect = control.getBoundingClientRect();
        const hit = document.elementFromPoint((rect.left + rect.right) / 2, (rect.top + rect.bottom) / 2);
        return { name: control.getAttribute("aria-label"), hit: hit === control };
      }),
    };
  });
  for (const ancestor of geometry.ancestors) {
    expect.soft(geometry.box.top, `${label} zoom clipped at top ${JSON.stringify(geometry)}`).toBeGreaterThanOrEqual(ancestor.top);
    expect.soft(geometry.box.bottom, `${label} zoom clipped at bottom ${JSON.stringify(geometry)}`).toBeLessThanOrEqual(ancestor.bottom);
  }
  expect.soft(geometry.box.left, `${label} zoom left`).toBeGreaterThanOrEqual(0);
  expect.soft(geometry.box.right, `${label} zoom right`).toBeLessThanOrEqual(width);
  expect.soft(geometry.box.top, `${label} zoom top (including sticky header)`).toBeGreaterThanOrEqual(57);
  expect.soft(geometry.box.bottom, `${label} zoom bottom`).toBeLessThanOrEqual(height);
  for (const control of geometry.controls) expect.soft(control.hit, `${label} ${control.name} center is obscured`).toBe(true);
  const slider = zoom.getByRole("slider", { name: "확대·축소" });
  const before = Number(await slider.inputValue());
  await zoom.getByRole("button", { name: "축소" }).click();
  const down = Number(await slider.inputValue());
  expect.soft(down, `${label} zoom out`).toBeLessThan(before);
  await zoom.getByRole("button", { name: "확대" }).click();
  const up = Number(await slider.inputValue());
  expect.soft(up, `${label} zoom in`).toBeGreaterThan(down);
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  expect.soft(Number(await slider.inputValue()), `${label} slider keyboard`).toBeGreaterThan(up);
}
