import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TestCase, Vitest } from "vitest/node";
import type { SpecCoverageReport } from "./domain/report/types.ts";
import { defineSpec } from "./index.ts";
import {
  type SpecCoverageReporterOptions,
  specCoverageReporter,
} from "./reporter.ts";

const spec = defineSpec("todo-add", {
  "render.form": {
    when: "open the add screen",
    yields: "a form to enter the title is shown",
  },
  "submit.ok": {
    given: "a title is entered",
    when: "submit the form",
    yields: ["the todo is created", "the screen goes back"],
  },
});

const createTestCase = (
  moduleId: string,
  meta: Record<string, unknown> = {},
  state: "passed" | "failed" = "passed",
): TestCase =>
  ({
    meta: () => meta,
    module: { moduleId },
    result: () => ({ state }),
  }) as unknown as TestCase;

/** The report `specPlay` adds, as `@storybook/addon-vitest` copies it to `meta.reports` */
const specPlayReport = (caseId: string) => ({
  result: { caseId },
  status: "passed",
  type: "spec-contract",
  version: 1,
});

const storyId = "todo-add--render-form";

const writeSpecFile = (dir: string, name = "spec.ts"): string => {
  mkdirSync(dir, { recursive: true });
  const file = join(dir, name);
  writeFileSync(file, "");
  return file;
};

describe("specCoverageReporter", () => {
  let rootDir = "";

  beforeEach(() => {
    rootDir = mkdtempSync(join(tmpdir(), "spec-contract-reporter-"));
    vi.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    rmSync(rootDir, { force: true, recursive: true });
  });

  const run = async (
    options: SpecCoverageReporterOptions,
    testCases: TestCase[],
  ): Promise<SpecCoverageReport> => {
    const reporter = specCoverageReporter(options);
    reporter.onInit?.({
      config: { root: rootDir },
      getRootProject: () => ({ import: async () => ({ spec }) }),
    } as unknown as Vitest);
    for (const testCase of testCases) reporter.onTestCaseResult?.(testCase);
    await reporter.onTestRunEnd?.([], [], "passed");
    return JSON.parse(
      readFileSync(join(rootDir, "coverage", "spec-coverage.json"), "utf8"),
    ) as SpecCoverageReport;
  };

  it("splits declared cases into satisfied and uncovered, and reports unknown ids", async () => {
    const featureDir = join(rootDir, "src", "features", "todo-add");
    const specFile = writeSpecFile(featureDir);

    const testFile = join(featureDir, "test.tsx");

    const report = await run({}, [
      createTestCase(testFile, { specContractCaseId: "todo-add.render.form" }),
      createTestCase(testFile, { specContractCaseId: "todo-add.removed" }),
      createTestCase(testFile, { unrelated: true }),
    ]);

    expect(report).toEqual({
      mode: "full",
      satisfied: ["todo-add.render.form"],
      sentences: {
        "todo-add.render.form":
          "When open the add screen / Then a form to enter the title is shown",
        "todo-add.submit.ok":
          "Given a title is entered / When submit the form / Then the todo is created / And the screen goes back",
      },
      specFiles: [specFile],
      uncovered: ["todo-add.submit.ok"],
      unknown: ["todo-add.removed"],
    } satisfies SpecCoverageReport);
  });

  it("does not count a failed test as covering its case", async () => {
    const featureDir = join(rootDir, "src", "todo-add");
    writeSpecFile(featureDir);

    const report = await run({}, [
      createTestCase(
        join(featureDir, "test.ts"),
        { specContractCaseId: "todo-add.render.form" },
        "failed",
      ),
    ]);

    expect(report.satisfied).toEqual([]);
    expect(report.uncovered).toEqual([
      "todo-add.render.form",
      "todo-add.submit.ok",
    ]);
  });

  it.each([
    {
      collectsSpec: true,
      mode: "full" as const,
      moduleFileName: "transform.test.ts",
      name: "full mode collects a nested feature's spec file whatever ran",
    },
    {
      collectsSpec: true,
      mode: "related" as const,
      moduleFileName: "test.tsx",
      name: "related mode collects the spec file next to a test file that ran",
    },
    {
      collectsSpec: false,
      mode: "related" as const,
      moduleFileName: "transform.test.ts",
      name: "related mode ignores a spec file next to a file that is not a spec test",
    },
  ])("$name", async ({ collectsSpec, mode, moduleFileName }) => {
    const featureDir = join(rootDir, "src", "parent", "features", "child");
    const specFile = writeSpecFile(featureDir);

    const report = await run({ mode }, [
      createTestCase(join(featureDir, moduleFileName)),
    ]);

    expect(report.specFiles).toEqual(collectsSpec ? [specFile] : []);
  });

  it.each([
    {
      collectsSpec: true,
      meta: { reports: [specPlayReport("todo-add.render.form")], storyId },
      name: "related mode collects the spec file next to a story that covers a case",
    },
    {
      collectsSpec: false,
      meta: { reports: [], storyId },
      name: "related mode ignores a spec file next to stories that cover no case",
    },
  ])("$name", async ({ collectsSpec, meta }) => {
    const featureDir = join(rootDir, "src", "todo-add");
    const specFile = writeSpecFile(featureDir);

    const report = await run({ mode: "related" }, [
      createTestCase(join(featureDir, "stories.tsx"), meta),
    ]);

    expect(report.specFiles).toEqual(collectsSpec ? [specFile] : []);
  });

  it("counts a story as covering the case in its spec-contract report", async () => {
    writeSpecFile(join(rootDir, "src", "todo-add"));
    const stories = join(rootDir, "src", "todo-add", "stories.tsx");

    const report = await run({}, [
      createTestCase(stories, {
        reports: [
          { result: {}, status: "passed", type: "a11y" },
          specPlayReport("todo-add.render.form"),
        ],
        storyId,
      }),
      createTestCase(stories, { reports: [{ type: "spec-contract" }] }),
    ]);

    expect(report.satisfied).toEqual(["todo-add.render.form"]);
    expect(report.unknown).toEqual([]);
  });

  it("related mode ignores spec files below the directory of a test that ran", async () => {
    const parentDir = join(rootDir, "src", "parent");
    writeSpecFile(join(parentDir, "features", "child"));

    const report = await run({ mode: "related" }, [
      createTestCase(join(parentDir, "test.tsx")),
    ]);

    expect(report.specFiles).toEqual([]);
  });

  it("takes the spec directory and the file names from the options", async () => {
    const featureDir = join(rootDir, "app", "todo-add");
    const specFile = writeSpecFile(featureDir, "todo-add.spec.ts");

    const report = await run(
      {
        mode: "related",
        specDir: "app",
        specFileName: "todo-add.spec.ts",
        testFileNames: ["todo-add.test.ts"],
      },
      [createTestCase(join(featureDir, "todo-add.test.ts"))],
    );

    expect(report.specFiles).toEqual([specFile]);
  });
});
