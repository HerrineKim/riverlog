import fs from "node:fs/promises";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { makeFictionalStoreRecords } from "../../src/lib/ops/fixture";

const widths = [320, 360, 390, 640, 768, 1024, 1440];
const STORE_DIR = path.join(process.cwd(), ".next", "ops-playwright-store");
const TEST_PASSWORD = process.env.OPS_PASSWORD ?? "fictional-ops-test-pw-16";

test.describe.serial("/ops layout and auth boundaries", () => {
  test.beforeAll(async () => {
    await fs.rm(STORE_DIR, { recursive: true, force: true });
    await fs.mkdir(STORE_DIR, { recursive: true });
  });

  test.afterAll(async () => {
    await fs.rm(STORE_DIR, { recursive: true, force: true });
  });

  test("unauthenticated HTML and RSC responses leak no fixture names", async ({
    page,
    request,
  }) => {
    const records = makeFictionalStoreRecords();
    await fs.writeFile(path.join(STORE_DIR, "macbook.json"), JSON.stringify(records.macbook));
    await fs.writeFile(path.join(STORE_DIR, "mac-mini.json"), JSON.stringify(records["mac-mini"]));

    const response = await page.goto("/ops", { waitUntil: "networkidle" });
    expect(response?.status()).toBe(200);
    const headers = response?.headers() ?? {};
    expect(headers["cache-control"]).toContain("no-store");
    expect(headers["x-robots-tag"]).toContain("noindex");

    const html = await response!.text();
    expect(html).not.toContain("fictional-skill");
    expect(html).not.toContain("sample-job");
    expect(html).not.toContain("긴한글작업");

    const bodyText = await page.locator("body").innerText();
    expect(bodyText).toContain("운영 대시보드 로그인");

    const rscRes = await request.get("/ops?_rsc=1", {
      headers: { RSC: "1" },
    });
    expect(rscRes.status()).toBe(200);
    const rscText = await rscRes.text();
    expect(rscText).not.toContain("fictional-skill");
    expect(rscText).not.toContain("sample-job");
    expect(rscText).not.toContain("긴한글작업");
  });

  test("login fits 320, 360, 390, 640, 768, 1024, 1440 viewports without horizontal overflow", async ({
    page,
  }) => {
    await page.goto("/ops", { waitUntil: "networkidle" });
    for (const width of widths) {
      await page.setViewportSize({ width, height: 844 });
      const { scrollWidth, clientWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(scrollWidth, `login width ${width}`).toBeLessThanOrEqual(clientWidth);
    }
  });

  test("authenticated dashboard renders unreadable state when both hosts are missing", async ({
    page,
  }) => {
    await fs.rm(path.join(STORE_DIR, "macbook.json"), { force: true });
    await fs.rm(path.join(STORE_DIR, "mac-mini.json"), { force: true });

    await page.goto("/ops", { waitUntil: "networkidle" });
    await page.getByLabel("비밀번호").fill(TEST_PASSWORD);
    await page.getByRole("button", { name: "로그인" }).click();
    await expect(page.getByRole("heading", { name: "기기 자동화 · 설정 현황" })).toBeVisible();

    const bodyText = await page.locator("body").innerText();
    expect(bodyText).toContain("두 기기의 데이터를 모두 읽지 못해 실패 여부를 확인할 수 없습니다.");
    expect(bodyText).not.toContain("실패한 자동화 없음");
    expect(bodyText).not.toContain("0개");
    expect(bodyText).not.toContain("조건에 맞는 정기 자동화가 없습니다");
    expect(bodyText).toContain("정기 자동화 수를 확인할 수 없습니다");
    expect(bodyText).toContain("일회성 작업과 꺼진 자동화 수를 확인할 수 없습니다");
  });

  test("authenticated dashboard with fixture data fits 320, 360, 390, 640, 768, 1024, 1440 without overflow", async ({
    page,
  }) => {
    const records = makeFictionalStoreRecords();
    const snapshot = records.macbook.snapshot;
    const old = new Date(Date.parse(snapshot.collectedAt) - 60000).toISOString();
    const failed = snapshot.automations[5]!;
    failed.nextRunAt = old;
    failed.owner = "fictional-owner";
    failed.name = "긴이름".repeat(40);
    const always = snapshot.automations[7]!;
    always.kind = "always-on";
    always.nextRunAt = null;
    const once = snapshot.automations.find((a) => a.kind === "once")!;
    once.name = "completed-once";
    once.nextRunAt = old;
    once.lastRun = { startedAt: old, finishedAt: null, result: "success" };
    snapshot.automations.find((a) => !a.enabled)!.lastRun = {
      startedAt: old,
      finishedAt: null,
      result: "failed",
    };
    await fs.writeFile(path.join(STORE_DIR, "macbook.json"), JSON.stringify(records.macbook));
    await fs.writeFile(path.join(STORE_DIR, "mac-mini.json"), JSON.stringify(records["mac-mini"]));

    await page.goto("/ops", { waitUntil: "networkidle" });
    await page.getByLabel("비밀번호").fill(TEST_PASSWORD);
    await page.getByRole("button", { name: "로그인" }).click();
    await expect(page.getByRole("heading", { name: "기기 자동화 · 설정 현황" })).toBeVisible();

    await expect(page.getByText(/읽은 범위에서 표시/)).toBeVisible();
    await expect(page.locator("summary").filter({ hasText: "읽은 범위" })).toHaveCount(2);
    await expect(page.getByText("실패 1", { exact: true })).toHaveClass(/text-danger/);
    await expect(page.getByText("실패 0", { exact: true })).not.toHaveClass(/text-danger/);
    await expect(page.locator("tbody")).toContainText("지남 · 수집 뒤 예정");
    await expect(page.locator("tbody")).toContainText("지남 · 실행 여부 불명");
    await expect(page.locator("li").filter({ hasText: "completed-once" })).not.toContainText(
      "실행 여부 불명",
    );
    await expect(page.locator("details").filter({ hasText: "꺼진 자동화" })).toContainText(
      /실패.*KST/,
    );
    await expect(page.locator("details").filter({ hasText: "일회성 작업" })).toContainText(
      /마감 \d{2}\.\d{2} \d{2}:\d{2} 지남 · 수집 뒤 예정/,
    );
    const unknown = page.getByText("결과 불명", { exact: true }).locator("span");
    await expect(unknown).toHaveCSS("background-image", /repeating-linear-gradient/);
    await page.evaluate(() => localStorage.setItem("theme", "light"));
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(unknown).toHaveCSS("background-image", /repeating-linear-gradient/);
    for (const width of widths) {
      await page.setViewportSize({ width, height: 844 });
      const { scrollWidth, clientWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(scrollWidth, `dashboard width ${width}`).toBeLessThanOrEqual(clientWidth);
      if (width === 390) {
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
        expect(
          await page.evaluate(() => document.documentElement.scrollHeight),
        ).toBeLessThanOrEqual(4000);
        await expect(page.locator("strong").filter({ hasText: "Mac mini" })).toBeInViewport();
      }
      const cells = page.locator("[data-slot]:visible");
      const count = width < 640 ? 6 : width < 1152 ? 12 : 24;
      await expect(cells).toHaveCount(count * 2);
      const ticks = page.locator("[data-tick]:visible");
      await expect(ticks).toHaveCount(10);
      expect(
        await ticks.evaluateAll((nodes) =>
          nodes.every((node) => node.clientHeight <= node.parentElement!.clientHeight),
        ),
      ).toBe(true);
      const boxes = await cells.evaluateAll((nodes) =>
        nodes.map((n) => {
          const { left, right, width, height } = n.getBoundingClientRect();
          return { left, right, width, height };
        }),
      );
      for (const [index, box] of boxes.entries()) {
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
        if (index % count) expect(box.left).toBeGreaterThanOrEqual(boxes[index - 1]!.right);
      }
      await expect(
        page.locator('section[aria-label="24시간 시간축"] [aria-live="polite"]'),
      ).toHaveCount(6);
      const failureName = page.getByText(snapshot.automations[5]!.name, { exact: true }).first();
      await expect(failureName).toBeVisible();
      expect(await failureName.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      await expect(page.getByText(/fictional-owner/).first()).toBeVisible();
      await cells.first().focus();
      await page.keyboard.press("ArrowRight");
      await expect(cells.nth(1)).toBeFocused();
      const failed = cells.filter({ hasText: "✕" }).first();
      await failed.click();
      await expect(failed).toHaveAttribute("aria-expanded", "true");
      await expect(
        page.locator('[aria-live="polite"]:visible').filter({ hasText: "실패" }).first(),
      ).toBeVisible();
      await failed.click();
    }
    await expect(page.locator("thead th[scope=col]")).toHaveCount(5);
    await page.getByLabel("자동화 이름 검색").fill("no-matching-sample");
    await expect(page.getByRole("status").filter({ hasText: "표시 0개" })).toBeVisible();
    await expect(page.getByText(/조건에 맞는 자동화가 없습니다/)).toBeVisible();
    await expect(page.locator("thead")).toHaveCount(0);
    await page.getByLabel("자동화 이름 검색").clear();
    await expect(page.locator("tbody")).toContainText("상시");
    await page.getByLabel("결과 상태 거르기").selectOption("skipped");
    await expect(page.locator("tbody").getByText("건너뜀", { exact: true }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /나머지/ })).toHaveCount(0);
  });

  test("separates unread sources from pending results and shows later runs", async ({ page }) => {
    const records = makeFictionalStoreRecords();
    const { snapshot } = records.macbook;
    const mini = records["mac-mini"];
    mini.storedAt = records.macbook.storedAt;
    mini.snapshot.collectedAt = snapshot.collectedAt;
    mini.snapshot.sources = [{ id: "orca", ok: true }];
    mini.snapshot.automations = [];
    const once = snapshot.automations.find((job) => job.kind === "once")!;
    const disabled = snapshot.automations.find((job) => !job.enabled)!;
    const startedAt = snapshot.collectedAt;
    const old = new Date(Date.parse(startedAt) - 60000).toISOString();
    once.enabled = true;
    once.nextRunAt = new Date(Date.now() + 3600000).toISOString();
    once.lastRun = null;
    once.recentRuns = [];
    disabled.lastRun = { startedAt, finishedAt: null, result: "running" };
    disabled.recentRuns = [{ startedAt: old, finishedAt: null, result: "failed" }];
    snapshot.automations = [once, disabled];
    const save = () =>
      fs.writeFile(path.join(STORE_DIR, "macbook.json"), JSON.stringify(records.macbook));
    await save();
    await fs.writeFile(path.join(STORE_DIR, "mac-mini.json"), JSON.stringify(mini));
    await page.goto("/ops", { waitUntil: "networkidle" });
    await page.getByLabel("비밀번호").fill(TEST_PASSWORD);
    await page.getByRole("button", { name: "로그인" }).click();
    await expect(page.getByText("실패한 자동화 없음", { exact: true }).locator("..")).toHaveClass(
      /text-accent/,
    );
    await expect(page.getByText("정기 자동화가 없습니다.", { exact: true })).toBeVisible();
    await expect(page.locator("details").filter({ hasText: "꺼진 자동화" })).toContainText("이후 실행 중");
    once.lastRun = { startedAt, finishedAt: null, result: "started" };
    once.recentRuns = [{ startedAt: old, finishedAt: null, result: "success" }];
    await save();
    await page.reload();
    await expect(page.getByText(/결과 미확인 1개/)).toBeVisible();
    await expect(page.getByText(/읽은 범위/)).toHaveCount(0);
    await expect(page.locator("details").filter({ hasText: "일회성 작업" })).toContainText("이후 시작만 확인");
  });

  test("search restores duplicate hidden settings", async ({ page }) => {
    const records = makeFictionalStoreRecords();
    const settings = records.macbook.snapshot.settings;
    settings.roles = ["[숨김]", "[숨김]"];
    settings.groups = [
      {
        id: "skills",
        items: ["하나", "둘", "셋", "넷"].map((summary, index) => ({
          name: index === 2 ? "alpha" : "[숨김]",
          summary,
        })),
      },
    ];
    await fs.mkdir(STORE_DIR, { recursive: true });
    await fs.writeFile(path.join(STORE_DIR, "mac-mini.json"), JSON.stringify(records["mac-mini"]));
    await fs.writeFile(path.join(STORE_DIR, "macbook.json"), JSON.stringify(records.macbook));
    await page.goto("/ops", { waitUntil: "networkidle" });
    await page.getByLabel("비밀번호").fill(TEST_PASSWORD);
    await page.getByRole("button", { name: "로그인" }).click();
    const search = page.getByLabel("MacBook 설정 항목 검색");
    const rows = page.locator("details li").filter({ hasText: /하나|둘|셋|넷/ });
    await expect(page.getByText("이름 숨김 3개")).toBeVisible();
    await search.fill("alpha");
    await expect(rows).toHaveCount(1);
    await expect(rows).toContainText("셋");
    await expect(page.getByText("MacBook에만 있음", { exact: true }).first()).toHaveCSS(
      "font-size",
      "12px",
    );
    await search.clear();
    await expect(rows).toHaveCount(4);
  });
});

test("distinguishes password errors and failed logout", async ({ page }) => {
  await page.goto("/ops", { waitUntil: "networkidle" });
  for (const status of [401, 403, 500]) {
    await page.route("**/auth/login", (route) => route.fulfill({ status }), { times: 1 });
    await page.getByLabel("비밀번호").fill(TEST_PASSWORD);
    await page.getByRole("button", { name: "로그인" }).click();
    await expect(
      page.getByText(
        status === 401
          ? "비밀번호가 맞지 않습니다."
          : "로그인하지 못했습니다. 잠시 후 다시 시도하세요.",
      ),
    ).toBeVisible();
  }
  await page.getByRole("button", { name: "로그인" }).click();
  await page.route("**/auth/logout", (route) => route.fulfill({ status: 403 }));
  await page.getByRole("button", { name: "로그아웃" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "로그아웃" })).toContainText(
    "로그아웃하지 못했습니다",
  );
});
