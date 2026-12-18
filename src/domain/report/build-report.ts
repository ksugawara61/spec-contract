/**
 * Matches what spec or scenario files declare against what the tests
 * covered. The vitest and the Playwright reporters share it.
 */
import type { SpecCoverageMode, SpecCoverageReport } from "./types.ts";

export type CoverageInput = {
  mode: SpecCoverageMode;
  /** The spec or scenario files that were read */
  files: string[];
  /** Declared id → its sentence */
  declared: Map<string, string>;
  /** Covered id → whether any of its tests passed */
  covered: Map<string, boolean>;
};

/** Records one test's result: an id counts as passed when any of its tests passed */
export const recordCoverage = (
  covered: Map<string, boolean>,
  id: string,
  passed: boolean,
): void => {
  covered.set(id, covered.get(id) === true || passed);
};

export const buildCoverageReport = ({
  covered,
  declared,
  files,
  mode,
}: CoverageInput): SpecCoverageReport => {
  const declaredIds = [...declared.keys()];
  const passed = (id: string) => covered.get(id) === true;
  return {
    mode,
    satisfied: declaredIds.filter(passed).toSorted(),
    sentences: Object.fromEntries(
      [...declared].toSorted(([a], [b]) => a.localeCompare(b)),
    ),
    specFiles: files.toSorted(),
    uncovered: declaredIds.filter((id) => !passed(id)).toSorted(),
    unknown: [...covered.keys()].filter((id) => !declared.has(id)).toSorted(),
  };
};

export const hasViolation = (report: SpecCoverageReport): boolean =>
  report.uncovered.length > 0 || report.unknown.length > 0;
