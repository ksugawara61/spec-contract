/**
 * The `spec-contract` command: reads the reports the vitest reporter wrote
 * and decides whether every declared case is covered.
 */
import { evaluateSpecReport } from "../../domain/report/violations.ts";
import { fileExists } from "../../infra/fs/files.ts";
import {
  readSpecReport,
  reportPathOf,
} from "../../infra/report/report-file.ts";

export type CheckOutput = {
  log: (line: string) => void;
  error: (line: string) => void;
};

export const USAGE = `Usage: spec-contract [project-path ...]

Reads <project-path>/coverage/spec-coverage.json, written by the
spec-contract/reporter vitest reporter, and exits with 1 when a declared
case is not covered or a test names an undeclared spec id.
The project path defaults to the current directory.`;

type ProjectResult = {
  specFiles: number;
  satisfied: number;
  violated: boolean;
};

/** Prints one project's report, or returns undefined when it has none */
const checkProject = (
  projectPath: string,
  output: CheckOutput,
): ProjectResult | undefined => {
  const reportFile = reportPathOf(projectPath);
  if (!fileExists(reportFile)) {
    output.error(
      `${reportFile} was not found. Run vitest with the spec-contract/reporter reporter first.`,
    );
    return undefined;
  }
  const report = readSpecReport(reportFile);
  output.log(`\n📋 Spec Coverage: ${projectPath}`);
  output.log("=".repeat(50));
  output.log(`Mode:       ${report.mode}`);
  output.log(`Spec files: ${report.specFiles.length}`);
  output.log(`Satisfied:  ${report.satisfied.length}`);

  const violations = evaluateSpecReport(report);
  if (violations.length > 0) {
    output.log("");
    for (const line of violations) output.log(line);
  }
  return {
    satisfied: report.satisfied.length,
    specFiles: report.specFiles.length,
    violated: violations.length > 0,
  };
};

/** Checks the reports of the given projects and returns the exit code */
export const runCheck = (args: string[], output: CheckOutput): number => {
  if (args.includes("--help") || args.includes("-h")) {
    output.log(USAGE);
    return 0;
  }
  const projectPaths = args.length > 0 ? args : ["."];
  const results: ProjectResult[] = [];
  for (const projectPath of projectPaths) {
    const result = checkProject(projectPath, output);
    if (result === undefined) return 1;
    results.push(result);
  }

  if (results.some(({ violated }) => violated)) {
    output.log("");
    return 1;
  }
  const specFiles = results.reduce((sum, item) => sum + item.specFiles, 0);
  const satisfied = results.reduce((sum, item) => sum + item.satisfied, 0);
  output.log(
    `\n✅ All spec cases are covered! (spec files: ${specFiles}, satisfied: ${satisfied})\n`,
  );
  return 0;
};
