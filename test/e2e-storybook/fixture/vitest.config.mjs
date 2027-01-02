// Stories run through @storybook/addon-vitest in jsdom, beside plain vitest
// tests. SPEC_CONTRACT_BROWSER=1 runs the stories in Chromium instead.
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import { playwright } from "@vitest/browser-playwright";
import { specCoverageReporter } from "spec-contract/reporter";
import { defineConfig } from "vitest/config";

const browser = {
  enabled: true,
  headless: true,
  instances: [{ browser: "chromium" }],
  provider: playwright({
    launchOptions: {
      executablePath: process.env.SPEC_CONTRACT_CHROMIUM_PATH || undefined,
    },
  }),
};

export default defineConfig({
  test: {
    projects: [
      {
        extends: true,
        plugins: [storybookTest({ configDir: ".storybook" })],
        test: {
          name: "storybook",
          ...(process.env.SPEC_CONTRACT_BROWSER === "1"
            ? { browser }
            : { environment: "jsdom" }),
        },
      },
      {
        extends: true,
        test: { include: ["src/**/test.ts"], name: "unit" },
      },
    ],
    reporters: [
      "default",
      specCoverageReporter({
        mode: process.env.SPEC_CONTRACT_MODE === "related" ? "related" : "full",
      }),
    ],
  },
});
