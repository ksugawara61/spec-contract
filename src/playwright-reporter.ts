/**
 * A Playwright reporter that matches the scenarios declared in scenario files
 * against the tests registered with `scenarioTest`, writes the result as
 * JSON, and fails the run when a scenario has no passing test.
 *
 * Unlike a vitest reporter, a Playwright reporter can fail the run, so no
 * separate command is needed. Playwright loads a reporter by module path and
 * calls it with `new`, so the entry default-exports a function that returns
 * the reporter. Scenario files are read without running them.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import type {
  FullConfig,
  FullResult,
  Reporter,
  Suite,
  TestCase,
  TestResult,
} from "@playwright/test/reporter";
import { formatScenarioStep } from "./index.ts";
import { SCENARIO_ANNOTATION_TYPE } from "./meta.ts";
import {
  type SpecCoverageMode,
  type SpecCoverageReport,
  writeSpecReport,
} from "./report.ts";
import { readDeclaredScenarios } from "./spec-source.ts";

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

const DEFAULT_OUTPUT_FILE = join("coverage", "scenario-coverage.json");

const listScenarioFiles = (rootDir: string, fileName: string): string[] => {
  if (!existsSync(rootDir)) return [];
  const entries = readdirSync(rootDir, { recursive: true }) as string[];
  return entries
    .filter((entry) => basename(entry) === fileName)
    .map((entry) => join(rootDir, entry));
};

/** Scenario id → description and steps, as one line per scenario */
const declaredScenariosOf = (files: string[]): Map<string, string> =>
  new Map(
    files.flatMap((file) =>
      readDeclaredScenarios(file, readFileSync(file, "utf8")).map(
        ({ description, given, scenarioId, steps }): [string, string] => [
          scenarioId,
          [
            description,
            `Given ${given}`,
            ...steps.map(formatScenarioStep),
          ].join(" / "),
        ],
      ),
    ),
  );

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

const buildReport = (
  mode: SpecCoverageMode,
  scenarioFiles: string[],
  declared: Map<string, string>,
  covered: Map<string, boolean>,
): SpecCoverageReport => {
  const declaredIds = [...declared.keys()];
  const passed = (id: string) => covered.get(id) === true;
  return {
    mode,
    satisfied: declaredIds.filter(passed).toSorted(),
    sentences: Object.fromEntries(
      [...declared].toSorted(([a], [b]) => a.localeCompare(b)),
    ),
    specFiles: scenarioFiles.toSorted(),
    uncovered: declaredIds.filter((id) => !passed(id)).toSorted(),
    unknown: [...covered.keys()].filter((id) => !declared.has(id)).toSorted(),
  };
};

const lineOf = (id: string, sentences: Record<string, string>) => {
  const sentence = sentences[id];
  return sentence === undefined ? `  - ${id}` : `  - ${id}: ${sentence}`;
};

const reportLinesOf = (report: SpecCoverageReport): string[] => [
  "",
  "📋 Scenario Coverage Report",
  "=".repeat(50),
  `Mode:           ${report.mode}`,
  `Scenario files: ${report.specFiles.length}`,
  `Satisfied:      ${report.satisfied.length}`,
  ...(report.uncovered.length > 0
    ? [
        "",
        "❌ Uncovered scenarios (write a test with scenarioTest for each):",
        ...report.uncovered.map((id) => lineOf(id, report.sentences)),
      ]
    : []),
  ...(report.unknown.length > 0
    ? [
        "",
        "❌ Unknown scenario ids (declare them with defineScenario, or fix the id):",
        ...report.unknown.map((id) => lineOf(id, report.sentences)),
      ]
    : []),
  ...(report.uncovered.length === 0 && report.unknown.length === 0
    ? ["", "✅ All declared scenarios are covered!"]
    : []),
  "",
];

/**
 * Add it to `reporter` in the Playwright config, next to another reporter:
 *
 * ```ts
 * reporter: [["list"], ["spec-contract/playwright-reporter", { mode: "full" }]]
 * ```
 */
function ScenarioCoverageReporter(
  options: ScenarioCoverageReporterOptions = {},
): Reporter {
  const mode = options.mode ?? "full";
  const scenarioFileName = options.scenarioFileName ?? "scenario.ts";
  const testFileNames = new Set(options.testFileNames ?? ["e2e.ts"]);
  const covered = new Map<string, boolean>();
  const executedTestDirs = new Set<string>();
  const state = { root: process.cwd() };

  const targetScenarioFiles = (): string[] =>
    mode === "full"
      ? listScenarioFiles(
          resolve(state.root, options.scenarioDir ?? "src"),
          scenarioFileName,
        )
      : [...executedTestDirs]
          .map((dir) => join(dir, scenarioFileName))
          .filter((file) => existsSync(file));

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
        executedTestDirs.add(dirname(testFile));
      }
      for (const annotation of testCase.annotations) {
        if (
          annotation.type !== SCENARIO_ANNOTATION_TYPE ||
          annotation.description === undefined
        ) {
          continue;
        }
        const id = annotation.description;
        covered.set(id, covered.get(id) === true || result.status === "passed");
      }
    },

    async onEnd(result: FullResult) {
      const scenarioFiles = targetScenarioFiles();
      const report = buildReport(
        mode,
        scenarioFiles,
        declaredScenariosOf(scenarioFiles),
        covered,
      );
      writeSpecReport(
        resolve(state.root, options.outputFile ?? DEFAULT_OUTPUT_FILE),
        report,
      );
      console.log(reportLinesOf(report).join("\n"));
      const violated = report.uncovered.length > 0 || report.unknown.length > 0;
      return violated && result.status === "passed"
        ? { status: "failed" as const }
        : undefined;
    },

    printsToStdio() {
      return false;
    },
  };
}

export default ScenarioCoverageReporter;
