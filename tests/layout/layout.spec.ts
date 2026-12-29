import { expect, test, type Page } from "@playwright/test";

const notes = ["kubernetes-request-path", "kubernetes-workloads", "kubernetes-security"];
const widths = [320, 390, 768, 1440];
const blog = "/blog/2023nyeon-hoego";
const mapUrl = "/knowledge?node=backend%2Fdatabases%2Fsql-basics";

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

for (const slug of [...notes, "blog"]) {
  const path = slug === "blog" ? blog : `/knowledge/dictionary/devops/kubernetes/${slug}`;
  test(`${path} fits each viewport`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status(), `${path} response`).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    if (slug !== "blog") {
      const links = page.getByRole("navigation", { name: "이전·다음 항목" }).getByRole("link");
      await expect(links).toHaveCount(2);
      const titles = await links.allTextContents();
      expect(Math.max(...titles.map((title) => title.length)), `${path} needs a long pager title`).toBeGreaterThan(25);
    }
    await rendered(page);
    for (const width of widths) {
      await test.step(`${width}x900`, async () => {
        await resizeAndSettle(page, width, 900, ["main", "h1", "nav[aria-label='이전·다음 항목']"]);
        const { scrollWidth, clientWidth } = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
        }));
        expect.soft(scrollWidth, `${path} ${width}x900: document ${scrollWidth}px exceeds viewport ${clientWidth}px by ${scrollWidth - clientWidth}px`).toBeLessThanOrEqual(clientWidth);
      });
    }
  });
}

const mapCases = [
  { width: 320, height: 844 }, { width: 390, height: 844 },
  { width: 639, height: 672 }, { width: 639, height: 673 },
  { width: 640, height: 576 }, { width: 640, height: 577 },
  { width: 640, height: 672 }, { width: 640, height: 673 },
  { width: 847, height: 672 }, { width: 848, height: 672 }, { width: 849, height: 672 },
  { width: 640, height: 800 }, { width: 768, height: 800 }, { width: 1440, height: 900 },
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
    if (!card || !zoom || !legend) throw new Error("Card, zoom or category legend is missing");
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
    return { card: cardRect, zoom: zoomRect, legend: legendRect, buttons };
  });
  const label = `/knowledge ${width}x${height} ${touch ? "touch" : "mouse"}`;
  for (const [name, box] of [["card", geometry.card], ["zoom", geometry.zoom], ["legend", geometry.legend]] as const) {
    expect.soft(box.width * box.height, `${label}: ${name} has zero size: ${JSON.stringify(box)}`).toBeGreaterThan(0);
  }
  expect.soft(geometry.buttons.length, `${label}: no category buttons`).toBeGreaterThan(0);
  const overlaps = (a: { left: number; right: number; top: number; bottom: number }, b: { left: number; right: number; top: number; bottom: number }) =>
    a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  expect.soft(overlaps(geometry.card, geometry.zoom), `${label}: card ${JSON.stringify(geometry.card)} overlaps zoom ${JSON.stringify(geometry.zoom)}`).toBe(false);
  const visible = geometry.buttons.filter(({ visible }) => visible.left < visible.right && visible.top < visible.bottom);
  expect.soft(visible.length, `${label}: no visible category buttons`).toBeGreaterThan(0);
  for (const button of visible) {
    for (const [name, box] of [["card", geometry.card], ["zoom", geometry.zoom]] as const) {
      expect.soft(overlaps(button.visible, box), `${label}: ${button.name} visible ${JSON.stringify(button.visible)} overlaps ${name} ${JSON.stringify(box)}`).toBe(false);
    }
  }
  if (width === 640 && height === 800) {
    await expect(page.getByRole("slider", { name: "확대·축소" })).toHaveAttribute("aria-orientation", "vertical");
  }
}

for (const touch of [false, true]) {
  test(`/knowledge ${touch ? "touch" : "mouse"} has no overlapping controls`, async ({ browser }) => {
    const context = await browser.newContext({ hasTouch: touch });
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
}
