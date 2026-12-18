/**
 * `spec-contract/playwright-reporter`: the Playwright reporter that fails the
 * run when a declared scenario has no passing test. Playwright loads a
 * reporter by module path and calls its default export with `new`.
 *
 * ```ts
 * reporter: [["list"], ["spec-contract/playwright-reporter", { mode: "full" }]]
 * ```
 */
import { ScenarioCoverageReporter } from "./runner/playwright/coverage-reporter.ts";

export default ScenarioCoverageReporter;

export type { ScenarioCoverageReporterOptions } from "./runner/playwright/coverage-reporter.ts";
