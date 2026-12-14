import { defineConfig } from "@playwright/test";
import base from "./playwright.config.mjs";

export default defineConfig({
  ...base,
  reporter: [
    ["list"],
    ["spec-contract/playwright-reporter", { mode: "related" }],
  ],
});
