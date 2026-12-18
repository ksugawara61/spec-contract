/**
 * Where the JSON report goes, and how it is written and read.
 */
import { join } from "node:path";
import type { SpecCoverageReport } from "../../domain/report/types.ts";
import { readText, writeText } from "../fs/files.ts";

/** Where the report goes by default, relative to a project's root. */
export const DEFAULT_REPORT_PATH = join("coverage", "spec-coverage.json");

export const reportPathOf = (projectPath: string): string =>
  join(projectPath, DEFAULT_REPORT_PATH);

export const writeSpecReport = (
  outputFile: string,
  report: SpecCoverageReport,
): void => {
  writeText(outputFile, `${JSON.stringify(report, null, 2)}\n`);
};

export const readSpecReport = (reportFile: string): SpecCoverageReport =>
  JSON.parse(readText(reportFile)) as SpecCoverageReport;
