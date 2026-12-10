/**
 * The JSON report the vitest reporter writes and the `spec-contract` command
 * reads. The reporter only collects: a reporter that throws cannot fail a
 * vitest run, so the command decides and exits with 1.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export type SpecCoverageMode = "full" | "related";

export type SpecCoverageReport = {
  mode: SpecCoverageMode;
  specFiles: string[];
  satisfied: string[];
  uncovered: string[];
  unknown: string[];
  /**
   * Spec id → sentence (`formatSpecCase`), for the declared cases only.
   * Unknown ids have no sentence.
   */
  sentences: Record<string, string>;
};

/** Where the report goes by default, relative to a project's root. */
export const DEFAULT_REPORT_PATH = join("coverage", "spec-coverage.json");

export const reportPathOf = (projectPath: string): string =>
  join(projectPath, DEFAULT_REPORT_PATH);

export const writeSpecReport = (
  outputFile: string,
  report: SpecCoverageReport,
): void => {
  mkdirSync(dirname(outputFile), { recursive: true });
  writeFileSync(outputFile, `${JSON.stringify(report, null, 2)}\n`);
};

export const readSpecReport = (reportFile: string): SpecCoverageReport =>
  JSON.parse(readFileSync(reportFile, "utf8")) as SpecCoverageReport;
