/**
 * A vitest reporter that matches the cases declared in spec files against the
 * tests registered with `specIt`, and writes the result as JSON.
 *
 * It only collects. The `spec-contract` command reads the JSON and fails the
 * check.
 */
import { basename, dirname, resolve } from "node:path";
import type { Reporter, TestCase, TestProject, Vitest } from "vitest/node";
import {
  buildCoverageReport,
  recordCoverage,
} from "../../domain/report/build-report.ts";
import {
  type ReportWording,
  reportLinesOf,
} from "../../domain/report/report-lines.ts";
import type { SpecCoverageMode } from "../../domain/report/types.ts";
import { isStoryMeta, specCaseIdOf } from "../../domain/spec/meta.ts";
import {
  formatSpecCase,
  type Spec,
  type SpecCases,
} from "../../domain/spec/spec.ts";
import { coverageFilesOf } from "../../usecase/coverage/coverage-files.ts";
import { saveSpecReport } from "../../usecase/coverage/report-files.ts";

export type SpecCoverageReporterOptions = {
  /**
   * `"full"` checks every spec file under `specDir`.
   * `"related"` checks only the spec files next to the test files that ran,
   * and next to the stories files with a story that covers a case (`specPlay`).
   * Defaults to `"full"`.
   */
  mode?: SpecCoverageMode;
  /** Where to look for spec files in `"full"` mode. Defaults to `<root>/src`. */
  specDir?: string;
  /** Where to write the report. Defaults to `<root>/coverage/spec-coverage.json`. */
  outputFile?: string;
  /** The file name of a spec. Defaults to `"spec.ts"`. */
  specFileName?: string;
  /**
   * The file names of the tests that implement a spec, next to it.
   * Defaults to `["test.ts", "test.tsx"]`.
   */
  testFileNames?: string[];
};

const WORDING: ReportWording = {
  allCovered: "✅ All declared spec cases are covered!",
  summary: (report) => [
    ["Mode:", report.mode],
    ["Spec files:", report.specFiles.length],
    ["Satisfied:", report.satisfied.length],
    ["Uncovered:", report.uncovered.length],
    ["Unknown:", report.unknown.length],
  ],
  title: "📋 Spec Coverage Report",
  uncovered: "❌ Uncovered spec cases:",
  unknown: "⚠️  Unknown spec ids (not declared in any spec file):",
};

type RunState = {
  covered: Map<string, boolean>;
  executedTestDirs: Set<string>;
  project: TestProject | undefined;
  root: string;
};

const isSpec = (value: unknown): value is Spec<string, SpecCases> =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as { featureId?: unknown }).featureId === "string" &&
  typeof (value as { cases?: unknown }).cases === "object" &&
  typeof (value as { caseId?: unknown }).caseId === "function";

/** Expands every spec a module exports into [spec id, sentence] pairs */
const collectDeclaredCases = (
  moduleExports: Record<string, unknown>,
): [string, string][] =>
  Object.values(moduleExports)
    .filter(isSpec)
    .flatMap((spec) =>
      Object.entries(spec.cases).map(([key, specCase]): [string, string] => [
        spec.caseId(key),
        formatSpecCase(specCase),
      ]),
    );

/** Loads the spec files through vitest, so they are read as the tests read them */
const declaredCasesOf = async (
  project: TestProject,
  specFiles: string[],
): Promise<Map<string, string>> => {
  const declared = await Promise.all(
    specFiles.map(async (specFile) =>
      collectDeclaredCases(
        await project.import<Record<string, unknown>>(specFile),
      ),
    ),
  );
  return new Map(declared.flat());
};

const finishRun = async (
  state: RunState,
  options: SpecCoverageReporterOptions,
): Promise<void> => {
  if (state.project === undefined) return;
  const mode = options.mode ?? "full";
  const specFiles = coverageFilesOf({
    executedDirs: state.executedTestDirs,
    fileName: options.specFileName ?? "spec.ts",
    mode,
    rootDir: resolve(state.root, options.specDir ?? "src"),
  });
  const report = buildCoverageReport({
    covered: state.covered,
    declared: await declaredCasesOf(state.project, specFiles),
    files: specFiles,
    mode,
  });
  saveSpecReport(state.root, options.outputFile, report);
  console.log(reportLinesOf(report, WORDING).join("\n"));
};

/**
 * Creates the reporter. Add it to `test.reporters` in the vitest config:
 *
 * ```ts
 * reporters: ["default", specCoverageReporter({ mode: "full" })]
 * ```
 */
export const specCoverageReporter = (
  options: SpecCoverageReporterOptions = {},
): Reporter => {
  const testFileNames = new Set(
    options.testFileNames ?? ["test.ts", "test.tsx"],
  );
  const state: RunState = {
    covered: new Map(),
    executedTestDirs: new Set(),
    project: undefined,
    root: process.cwd(),
  };
  return {
    onInit(vitest: Vitest) {
      state.project = vitest.getRootProject();
      state.root = vitest.config.root;
    },

    onTestCaseResult(testCase: TestCase) {
      const { moduleId } = testCase.module;
      const meta = testCase.meta();
      const specId = specCaseIdOf(meta);
      const isCaseStory = specId !== undefined && isStoryMeta(meta);
      if (isCaseStory || testFileNames.has(basename(moduleId))) {
        state.executedTestDirs.add(dirname(moduleId));
      }
      if (specId === undefined) return;
      recordCoverage(
        state.covered,
        specId,
        testCase.result().state === "passed",
      );
    },

    async onTestRunEnd() {
      await finishRun(state, options);
    },
  };
};
