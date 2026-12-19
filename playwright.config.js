import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  workers: 1,
  timeout: 45000,
  expect: { timeout: 9000 },
  use: {
    channel: process.env.PAPERKIT_BROWSER || "msedge",
    offline: true,
    viewport: { width: 1400, height: 960 },
  },
  reporter: "list",
});
