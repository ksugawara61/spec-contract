/**
 * A Playwright reporter that matches the scenarios declared in scenario files
 * against the tests registered with `scenarioTest`, writes the result as
 * JSON, and fails the run when a scenario has no passing test.
 *
 * Unlike a vitest reporter, a Playwright reporter can fail the run, so no
 * separate command is needed. Scenario files are read without running them.
 */
import { basename, dirname, resolve } from "node:path";
import type {
  FullConfig,
  FullResult,
  Reporter,
  Suite,
  TestCase,
  TestResult,
} from "@playwright/test/reporter";
import {
  buildCoverageReport,
  hasViolation,
  recordCoverage,
} from "../../domain/report/build-report.ts";
import {
  type ReportWording,
  reportLinesOf,
} from "../../domain/report/report-lines.ts";
import type { SpecCoverageMode } from "../../domain/report/types.ts";
import { SCENARIO_ANNOTATION_TYPE } from "../../domain/spec/meta.ts";
import { coverageFilesOf } from "../../usecase/coverage/coverage-files.ts";
import { declaredScenariosOf } from "../../usecase/coverage/declared-scenarios.ts";
import { saveScenarioReport } from "../../usecase/coverage/report-files.ts";

export type ScenarioCoverageReporterOptions = {
  /**
   * `"full"` checks every scenario file under `scenarioDir`.
   * `"related"` checks only the scenario files next to the test files that ran.
   * Defaults to `"full"`.
   */
  mode?: SpecCoverageMode;
  /** Where to look for scenario files in `"full"` mode. Defaults to `src`, next to the config. */
  scenarioDir?: string;
  /** Where to write the report. Defaults to `coverage/scenario-coverage.json`, next to the config. */
  outputFile?: string;
  /** The file name of a scenario. Defaults to `"scenario.ts"`. */
  scenarioFileName?: string;
  /** The file names of the tests next to a scenario. Defaults to `["e2e.ts"]`. */
  testFileNames?: string[];
};

const WORDING: ReportWording = {
  allCovered: "✅ All declared scenarios are covered!",
  summary: (report) => [
    ["Mode:", report.mode],
    ["Scenario files:", report.specFiles.length],
    ["Satisfied:", report.satisfied.length],
  ],
  title: "📋 Scenario Coverage Report",
  uncovered:
    "❌ Uncovered scenarios (write a test with scenarioTest for each):",
  unknown:
    "❌ Unknown scenario ids (declare them with defineScenario, or fix the id):",
};

type RunState = {
  covered: Map<string, boolean>;
  executedTestDirs: Set<string>;
  root: string;
};

/**
 * The test file a test belongs to. `scenarioTest` calls `test` from this
 * package, so Playwright sets the locations of the test and of its file suite
 * to this package. The file suite's title is still the test file, relative
 * to the project's `testDir`.
 */
const testFileOf = (suite: Suite | undefined): string | undefined => {
  if (suite === undefined) return undefined;
  if (suite.type !== "file") return testFileOf(suite.parent);
  const testDir = suite.project()?.testDir;
  return testDir === undefined ? undefined : resolve(testDir, suite.title);
};

/** The scenario ids a test covers, from its annotations */
const scenarioIdsOf = (testCase: TestCase): string[] =>
  testCase.annotations.flatMap(({ description, type }) =>
    type === SCENARIO_ANNOTATION_TYPE && description !== undefined
      ? [description]
      : [],
  );

const finishRun = (
  state: RunState,
  options: ScenarioCoverageReporterOptions,
  result: FullResult,
): { status: "failed" } | undefined => {
  const mode = options.mode ?? "full";
  const scenarioFiles = coverageFilesOf({
    executedDirs: state.executedTestDirs,
    fileName: options.scenarioFileName ?? "scenario.ts",
    mode,
    rootDir: resolve(state.root, options.scenarioDir ?? "src"),
  });
  const report = buildCoverageReport({
    covered: state.covered,
    declared: declaredScenariosOf(scenarioFiles),
    files: scenarioFiles,
    mode,
  });
  saveScenarioReport(state.root, options.outputFile, report);
  console.log(reportLinesOf(report, WORDING).join("\n"));
  return hasViolation(report) && result.status === "passed"
    ? { status: "failed" }
    : undefined;
};

/**
 * Add it to `reporter` in the Playwright config, next to another reporter:
 *
 * ```ts
 * reporter: [["list"], ["spec-contract/playwright-reporter", { mode: "full" }]]
 * ```
 *
 * Playwright loads a reporter by module path and calls it with `new`, so this
 * is a function declaration that returns the reporter.
 */
export function ScenarioCoverageReporter(
  options: ScenarioCoverageReporterOptions = {},
): Reporter {
  const testFileNames = new Set(options.testFileNames ?? ["e2e.ts"]);
  const state: RunState = {
    covered: new Map(),
    executedTestDirs: new Set(),
    root: process.cwd(),
  };
  return {
    onBegin(config: FullConfig) {
      state.root =
        config.configFile === undefined
          ? config.rootDir
          : dirname(config.configFile);
    },

    onTestEnd(testCase: TestCase, result: TestResult) {
      const testFile = testFileOf(testCase.parent);
      if (testFile !== undefined && testFileNames.has(basename(testFile))) {
        state.executedTestDirs.add(dirname(testFile));
      }
      for (const id of scenarioIdsOf(testCase)) {
        recordCoverage(state.covered, id, result.status === "passed");
      }
    },

    async onEnd(result: FullResult) {
      return finishRun(state, options, result);
    },

    printsToStdio() {
      return false;
    },
  };
}
