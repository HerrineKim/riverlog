import { expect, test, type Page } from "@playwright/test";

const notes = ["kubernetes-request-path", "kubernetes-workloads", "kubernetes-security"];
const widths = [320, 390, 768, 1440];
const blog = "/blog/2023nyeon-hoego";

async function rendered(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() =>
    [...document.querySelectorAll("figure.mermaid-diagram")].every((figure) => figure.hasAttribute("data-rendered")),
  );
}

for (const width of widths) {
  for (const slug of [...notes, "blog"]) {
    const path = slug === "blog" ? blog : `/knowledge/dictionary/devops/kubernetes/${slug}`;
    test(`${path} fits ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      const response = await page.goto(path);
      expect(response?.status(), `${path} ${width}px response`).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      if (slug !== "blog") {
        const links = page.getByRole("navigation", { name: "이전·다음 항목" }).getByRole("link");
        await expect(links).toHaveCount(2);
        const titles = await links.allTextContents();
        expect(Math.max(...titles.map((title) => title.length)), `${path} needs a long pager title`).toBeGreaterThan(25);
      }
      await rendered(page);
      const { scrollWidth, clientWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(scrollWidth, `${path} ${width}x900: document ${scrollWidth}px exceeds viewport ${clientWidth}px by ${scrollWidth - clientWidth}px`).toBeLessThanOrEqual(clientWidth);
    });
  }
}

const mapCases = [
  { width: 320, height: 844 }, { width: 390, height: 844 },
  { width: 639, height: 672 }, { width: 639, height: 673 },
  { width: 640, height: 576 }, { width: 640, height: 577 },
  { width: 640, height: 672 }, { width: 640, height: 673 },
  { width: 847, height: 672 }, { width: 848, height: 672 }, { width: 849, height: 672 },
  { width: 768, height: 800 }, { width: 1440, height: 900 },
  { width: 640, height: 672, touch: true }, { width: 640, height: 673, touch: true },
  { width: 640, height: 736, touch: true }, { width: 640, height: 737, touch: true },
  { width: 848, height: 736, touch: true }, { width: 849, height: 736, touch: true },
];

for (const { width, height, touch = false } of mapCases) {
  test(`/knowledge ${width}x${height}${touch ? " touch" : " mouse"} has no overlapping controls`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch });
    const page = await context.newPage();
    try {
      await page.goto("/knowledge?node=backend%2Fdatabases%2Fsql-basics");
      const card = page.getByRole("region", { name: "선택한 노드" });
      const zoom = page.getByRole("group", { name: "확대·축소" });
      const firstCategory = page.getByRole("button", { name: /^Frontend\s*\d/ });
      await expect(card).toBeVisible();
      await expect(card.getByRole("link", { name: /노트 열기/ })).toBeVisible();
      await expect(zoom).toBeVisible();
      await expect(firstCategory).toBeAttached();
      await rendered(page);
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
              top: Math.max(box.top, legendRect.top, 0),
              bottom: Math.min(box.bottom, legendRect.bottom, innerHeight),
            },
          };
        });
        return { card: cardRect, zoom: zoomRect, legend: legendRect, buttons };
      });
      const label = `/knowledge ${width}x${height} ${touch ? "touch" : "mouse"}`;
      for (const [name, box] of [["card", geometry.card], ["zoom", geometry.zoom], ["legend", geometry.legend]] as const) {
        expect(box.width * box.height, `${label}: ${name} has zero size: ${JSON.stringify(box)}`).toBeGreaterThan(0);
      }
      expect(geometry.buttons.length, `${label}: no category buttons`).toBeGreaterThan(0);
      const overlaps = (a: { left: number; right: number; top: number; bottom: number }, b: { left: number; right: number; top: number; bottom: number }) =>
        a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      expect(overlaps(geometry.card, geometry.zoom), `${label}: card ${JSON.stringify(geometry.card)} overlaps zoom ${JSON.stringify(geometry.zoom)}`).toBe(false);
      const visible = geometry.buttons.filter(({ visible }) => visible.left < visible.right && visible.top < visible.bottom);
      expect(visible.length, `${label}: no visible category buttons`).toBeGreaterThan(0);
      for (const button of visible) {
        for (const [name, box] of [["card", geometry.card], ["zoom", geometry.zoom]] as const) {
          expect(overlaps(button.visible, box), `${label}: ${button.name} visible ${JSON.stringify(button.visible)} overlaps ${name} ${JSON.stringify(box)}`).toBe(false);
        }
      }
    } finally {
      await context.close();
    }
  });
}
