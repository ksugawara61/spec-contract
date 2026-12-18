/**
 * `spec-contract/reporter`: the vitest reporter that collects which declared
 * cases the tests cover. It depends on Node.js and vitest, so it is a
 * subpath and never part of the main entry.
 */
import { specCoverageReporter as specCoverageReporterOf } from "./runner/vitest/coverage-reporter.ts";

/**
 * Creates the reporter. Add it to `test.reporters` in the vitest config:
 *
 * ```ts
 * reporters: ["default", specCoverageReporter({ mode: "full" })]
 * ```
 */
export const specCoverageReporter = specCoverageReporterOf;

export type { SpecCoverageReporterOptions } from "./runner/vitest/coverage-reporter.ts";
/** Re-exported so that loading this entry also types `meta.specContractCaseId` */
export type { SpecContractTaskMeta } from "./vitest-meta.ts";
