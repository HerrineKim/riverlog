import fs from "node:fs/promises";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { makeFictionalStoreRecords } from "../../src/lib/ops/fixture";

const widths = [320, 390, 768, 1440];
const STORE_DIR =
  process.env.OPS_LOCAL_STORE_DIR ?? path.join(process.cwd(), ".tmp", "ops-playwright-store");
const TEST_PASSWORD = process.env.OPS_PASSWORD ?? "fictional-ops-test-pw-16";

test.describe.serial("/ops layout and auth boundaries", () => {
  test.beforeAll(async () => {
    await fs.rm(STORE_DIR, { recursive: true, force: true });
    await fs.mkdir(STORE_DIR, { recursive: true });
  });

  test.afterAll(async () => {
    await fs.rm(STORE_DIR, { recursive: true, force: true });
  });

  test("unauthenticated HTML and RSC responses leak no fixture names", async ({ page, request }) => {
    const records = makeFictionalStoreRecords();
    await fs.writeFile(path.join(STORE_DIR, "macbook.json"), JSON.stringify(records.macbook));
    await fs.writeFile(path.join(STORE_DIR, "mac-mini.json"), JSON.stringify(records["mac-mini"]));

    const response = await page.goto("/ops");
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

  test("login fits 320, 390, 768, 1440 viewports without horizontal overflow", async ({ page }) => {
    await page.goto("/ops");
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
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

    await page.goto("/ops");
    await page.getByLabel("비밀번호").fill(TEST_PASSWORD);
    await page.getByRole("button", { name: "로그인" }).click();
    await expect(page.getByRole("heading", { name: "기기 자동화 · 설정 현황" })).toBeVisible();

    const bodyText = await page.locator("body").innerText();
    expect(bodyText).toContain("두 기기의 데이터를 모두 읽지 못해 실패 여부를 확인할 수 없습니다.");
    expect(bodyText).not.toContain("실패한 자동화 없음");
  });

  test("authenticated dashboard with fixture data fits 320, 390, 768, 1440 without overflow", async ({
    page,
  }) => {
    const records = makeFictionalStoreRecords();
    await fs.writeFile(path.join(STORE_DIR, "macbook.json"), JSON.stringify(records.macbook));
    await fs.writeFile(path.join(STORE_DIR, "mac-mini.json"), JSON.stringify(records["mac-mini"]));

    await page.goto("/ops");
    await page.getByLabel("비밀번호").fill(TEST_PASSWORD);
    await page.getByRole("button", { name: "로그인" }).click();
    await expect(page.getByRole("heading", { name: "기기 자동화 · 설정 현황" })).toBeVisible();

    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      const { scrollWidth, clientWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(scrollWidth, `dashboard width ${width}`).toBeLessThanOrEqual(clientWidth);
    }
  });
});
