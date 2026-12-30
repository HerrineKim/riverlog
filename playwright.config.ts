import path from "node:path";
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/layout",
  fullyParallel: true,
  workers: process.env.CI ? 4 : 2,
  retries: 0,
  use: { baseURL: "http://127.0.0.1:3152", headless: true },
  webServer: {
    command: "npm run start -- -p 3152",
    url: "http://127.0.0.1:3152",
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      OPS_PASSWORD: process.env.OPS_PASSWORD ?? "fictional-ops-test-pw-16",
      OPS_SESSION_SECRET: process.env.OPS_SESSION_SECRET ?? "fictional-ops-session-secret-32chars",
      OPS_LOCAL_STORE_DIR:
        process.env.OPS_LOCAL_STORE_DIR ?? path.join(process.cwd(), ".tmp", "ops-playwright-store"),
    },
  },
});
