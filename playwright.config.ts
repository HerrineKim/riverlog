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
  },
});
