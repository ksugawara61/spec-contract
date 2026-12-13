import { defineConfig } from "@playwright/test";

export default defineConfig({
  reporter: [["list"], ["spec-contract/playwright-reporter"]],
  outputDir: "test-results",
  testDir: "src",
  testMatch: "**/e2e.ts",
  use: {
    launchOptions: {
      executablePath: process.env.SPEC_CONTRACT_CHROMIUM_PATH || undefined,
    },
  },
});
