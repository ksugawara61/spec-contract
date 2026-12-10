/**
 * A vitest reporter that matches the cases declared in spec files against the
 * tests registered with `specIt`, and writes the result as JSON.
 *
 * It only collects. The `spec-contract` command reads the JSON and fails the
 * check. It depends on Node.js and vitest, so it is a subpath
 * (`spec-contract/reporter`) and never part of the main entry.
 */
import { existsSync, readdirSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import type { Reporter, TestCase, TestProject, Vitest } from "vitest/node";
import { formatSpecCase, type Spec, type SpecCases } from "./index.ts";
import { specCaseIdOf } from "./meta.ts";
import {
  DEFAULT_REPORT_PATH,
  type SpecCoverageMode,
  type SpecCoverageReport,
  writeSpecReport,
} from "./report.ts";

export type SpecCoverageReporterOptions = {
  /**
   * `"full"` checks every spec file under `specDir`.
   * `"related"` checks only the spec files next to the test files that ran.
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

type CoveredCase = {
  specId: string;
  passed: boolean;
};

const isSpec = (value: unknown): value is Spec<string, SpecCases> =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as { featureId?: unknown }).featureId === "string" &&
  typeof (value as { cases?: unknown }).cases === "object" &&
  typeof (value as { caseId?: unknown }).caseId === "function";

const listSpecFiles = (rootDir: string, specFileName: string): string[] => {
  if (!existsSync(rootDir)) return [];
  const entries = readdirSync(rootDir, { recursive: true }) as string[];
  return entries
    .filter((entry) => basename(entry) === specFileName)
    .map((entry) => join(rootDir, entry));
};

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

const buildReport = (
  mode: SpecCoverageMode,
  specFiles: string[],
  declaredSentences: Map<string, string>,
  coveredCases: CoveredCase[],
): SpecCoverageReport => {
  const declaredIds = [...declaredSentences.keys()];
  const coveredIds = new Set(coveredCases.map(({ specId }) => specId));
  const passedIds = new Set(
    coveredCases.filter(({ passed }) => passed).map(({ specId }) => specId),
  );
  return {
    mode,
    satisfied: declaredIds.filter((id) => passedIds.has(id)).toSorted(),
    sentences: Object.fromEntries(
      [...declaredSentences].toSorted(([a], [b]) => a.localeCompare(b)),
    ),
    specFiles: specFiles.toSorted(),
    uncovered: declaredIds.filter((id) => !passedIds.has(id)).toSorted(),
    unknown: [...coveredIds]
      .filter((id) => !declaredSentences.has(id))
      .toSorted(),
  };
};

const specLineOf = (specId: string, sentences: Record<string, string>) => {
  const sentence = sentences[specId];
  return sentence === undefined
    ? `  - ${specId}`
    : `  - ${specId}: ${sentence}`;
};

const printReport = (report: SpecCoverageReport): void => {
  const lines = [
    "",
    "📋 Spec Coverage Report",
    "=".repeat(50),
    `Mode:       ${report.mode}`,
    `Spec files: ${report.specFiles.length}`,
    `Satisfied:  ${report.satisfied.length}`,
    `Uncovered:  ${report.uncovered.length}`,
    `Unknown:    ${report.unknown.length}`,
    ...(report.uncovered.length > 0
      ? [
          "",
          "❌ Uncovered spec cases:",
          ...report.uncovered.map((id) => specLineOf(id, report.sentences)),
        ]
      : []),
    ...(report.unknown.length > 0
      ? [
          "",
          "⚠️  Unknown spec ids (not declared in any spec file):",
          ...report.unknown.map((id) => specLineOf(id, report.sentences)),
        ]
      : []),
    ...(report.uncovered.length === 0 && report.unknown.length === 0
      ? ["", "✅ All declared spec cases are covered!"]
      : []),
    "",
  ];
  console.log(lines.join("\n"));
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
  const mode = options.mode ?? "full";
  const specFileName = options.specFileName ?? "spec.ts";
  const testFileNames = new Set(
    options.testFileNames ?? ["test.ts", "test.tsx"],
  );
  const coveredCases: CoveredCase[] = [];
  const executedTestDirs = new Set<string>();
  let project: TestProject | undefined;
  let root = process.cwd();

  /**
   * In `"related"` mode, only the spec file next to each test that ran.
   * Searching recursively would count nested features whose tests did not
   * run as uncovered.
   */
  const targetSpecFiles = (): string[] => {
    if (mode === "full") {
      return listSpecFiles(
        resolve(root, options.specDir ?? "src"),
        specFileName,
      );
    }
    return [...executedTestDirs]
      .map((dir) => join(dir, specFileName))
      .filter((specFile) => existsSync(specFile));
  };

  return {
    onInit(vitest: Vitest) {
      project = vitest.getRootProject();
      root = vitest.config.root;
    },

    onTestCaseResult(testCase: TestCase) {
      const { moduleId } = testCase.module;
      if (testFileNames.has(basename(moduleId))) {
        executedTestDirs.add(dirname(moduleId));
      }
      const passed = testCase.result().state === "passed";
      const specId = specCaseIdOf(testCase.meta());
      if (specId !== undefined) coveredCases.push({ passed, specId });
    },

    async onTestRunEnd() {
      if (project === undefined) return;
      const loader = project;
      const specFiles = targetSpecFiles();
      const declared = await Promise.all(
        specFiles.map(async (specFile) =>
          collectDeclaredCases(
            await loader.import<Record<string, unknown>>(specFile),
          ),
        ),
      );
      const report = buildReport(
        mode,
        specFiles,
        new Map(declared.flat()),
        coveredCases,
      );
      writeSpecReport(
        resolve(root, options.outputFile ?? DEFAULT_REPORT_PATH),
        report,
      );
      printReport(report);
    },
  };
};

/** Re-exported so that loading this entry also types `meta.specContractCaseId` */
export type { SpecContractTaskMeta } from "./vitest-meta.ts";
