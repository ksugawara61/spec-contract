/**
 * Where the reporters save their JSON report.
 */
import { join, resolve } from "node:path";
import type { SpecCoverageReport } from "../../domain/report/types.ts";
import {
  DEFAULT_REPORT_PATH,
  writeSpecReport,
} from "../../infra/report/report-file.ts";

const SCENARIO_REPORT_PATH = join("coverage", "scenario-coverage.json");

/** Saves the vitest reporter's report: `<root>/coverage/spec-coverage.json` by default */
export const saveSpecReport = (
  root: string,
  outputFile: string | undefined,
  report: SpecCoverageReport,
): void => {
  writeSpecReport(resolve(root, outputFile ?? DEFAULT_REPORT_PATH), report);
};

/** Saves the Playwright reporter's report: `<root>/coverage/scenario-coverage.json` by default */
export const saveScenarioReport = (
  root: string,
  outputFile: string | undefined,
  report: SpecCoverageReport,
): void => {
  writeSpecReport(resolve(root, outputFile ?? SCENARIO_REPORT_PATH), report);
};
