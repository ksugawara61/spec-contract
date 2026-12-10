/**
 * Reads the reports the reporter wrote and decides whether every declared
 * case is covered. The `spec-contract` command is a thin wrapper around
 * `runCheck`.
 */
import { existsSync } from "node:fs";
import {
  readSpecReport,
  reportPathOf,
  type SpecCoverageReport,
} from "./report.ts";

export type CheckOutput = {
  log: (line: string) => void;
  error: (line: string) => void;
};

export const USAGE = `Usage: spec-contract [project-path ...]

Reads <project-path>/coverage/spec-coverage.json, written by the
spec-contract/reporter vitest reporter, and exits with 1 when a declared
case is not covered or a test annotates an undeclared spec id.
The project path defaults to the current directory.`;

const featureIdOf = (specId: string): string => specId.split(".")[0] ?? "";

const groupByFeature = (specIds: string[]): Map<string, string[]> =>
  specIds.reduce((grouped, specId) => {
    const featureId = featureIdOf(specId);
    grouped.set(featureId, [...(grouped.get(featureId) ?? []), specId]);
    return grouped;
  }, new Map<string, string[]>());

const specLineOf = (specId: string, sentences: Record<string, string>) => {
  const sentence = sentences[specId];
  return sentence === undefined
    ? `    - ${specId}`
    : `    - ${specId}: ${sentence}`;
};

const violationLinesOf = (
  heading: string,
  specIds: string[],
  sentences: Record<string, string>,
): string[] => [
  heading,
  ...[...groupByFeature(specIds)].flatMap(([featureId, ids]) => [
    `  ${featureId}:`,
    ...ids.map((specId) => specLineOf(specId, sentences)),
  ]),
];

/**
 * Returns the lines that explain every violation, grouped by feature, or an
 * empty array when there is none. Each heading says how to fix it.
 */
export const evaluateSpecReport = (report: SpecCoverageReport): string[] => {
  const sentences = report.sentences ?? {};
  return [
    ...(report.uncovered.length > 0
      ? violationLinesOf(
          "❌ Uncovered spec cases (write a test with specIt for each):",
          report.uncovered,
          sentences,
        )
      : []),
    ...(report.unknown.length > 0
      ? violationLinesOf(
          "❌ Unknown spec ids (declare them in a spec file, or fix the id in the test):",
          report.unknown,
          sentences,
        )
      : []),
  ];
};

/** Checks the reports of the given projects and returns the exit code */
export const runCheck = (args: string[], output: CheckOutput): number => {
  if (args.includes("--help") || args.includes("-h")) {
    output.log(USAGE);
    return 0;
  }
  const projectPaths = args.length > 0 ? args : ["."];

  let hasViolation = false;
  let totalSpecFiles = 0;
  let totalSatisfied = 0;

  for (const projectPath of projectPaths) {
    const reportFile = reportPathOf(projectPath);
    if (!existsSync(reportFile)) {
      output.error(
        `${reportFile} was not found. Run vitest with the spec-contract/reporter reporter first.`,
      );
      return 1;
    }
    const report = readSpecReport(reportFile);
    totalSpecFiles += report.specFiles.length;
    totalSatisfied += report.satisfied.length;

    output.log(`\n📋 Spec Coverage: ${projectPath}`);
    output.log("=".repeat(50));
    output.log(`Mode:       ${report.mode}`);
    output.log(`Spec files: ${report.specFiles.length}`);
    output.log(`Satisfied:  ${report.satisfied.length}`);

    const violations = evaluateSpecReport(report);
    if (violations.length > 0) {
      hasViolation = true;
      output.log("");
      for (const line of violations) output.log(line);
    }
  }

  if (hasViolation) {
    output.log("");
    return 1;
  }
  output.log(
    `\n✅ All spec cases are covered! (spec files: ${totalSpecFiles}, satisfied: ${totalSatisfied})\n`,
  );
  return 0;
};
