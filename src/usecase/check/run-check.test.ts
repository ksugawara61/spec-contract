import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { SpecCoverageReport } from "../../domain/report/types.ts";
import { evaluateSpecReport } from "../../domain/report/violations.ts";
import {
  reportPathOf,
  writeSpecReport,
} from "../../infra/report/report-file.ts";
import { runCheck } from "./run-check.ts";

const coveredReport: SpecCoverageReport = {
  mode: "full",
  satisfied: ["todo-add.render.form"],
  sentences: { "todo-add.render.form": "When open / Then a form is shown" },
  specFiles: ["src/todo-add/spec.ts"],
  uncovered: [],
  unknown: [],
};

const violatingReport: SpecCoverageReport = {
  ...coveredReport,
  satisfied: [],
  uncovered: ["todo-add.render.form"],
  unknown: ["todo-edit.removed"],
};

describe("evaluateSpecReport", () => {
  it("returns no lines when every case is covered", () => {
    expect(evaluateSpecReport(coveredReport)).toEqual([]);
  });

  it("groups uncovered and unknown ids by feature, with their sentences", () => {
    expect(evaluateSpecReport(violatingReport)).toEqual([
      "❌ Uncovered spec cases (write a test with specIt for each):",
      "  todo-add:",
      "    - todo-add.render.form: When open / Then a form is shown",
      "❌ Unknown spec ids (declare them in a spec file, or fix the id in the test):",
      "  todo-edit:",
      "    - todo-edit.removed",
    ]);
  });
});

describe("runCheck", () => {
  let rootDir = "";
  let logs: string[] = [];
  let errors: string[] = [];
  const output = {
    error: (line: string) => errors.push(line),
    log: (line: string) => logs.push(line),
  };

  beforeEach(() => {
    rootDir = mkdtempSync(join(tmpdir(), "spec-contract-check-"));
    logs = [];
    errors = [];
  });

  afterEach(() => {
    rmSync(rootDir, { force: true, recursive: true });
  });

  it("exits with 0 when every project is covered", () => {
    writeSpecReport(reportPathOf(rootDir), coveredReport);

    expect(runCheck([rootDir], output)).toBe(0);
    expect(logs.at(-1)).toContain("All spec cases are covered!");
  });

  it("exits with 1 and explains the violations", () => {
    writeSpecReport(reportPathOf(rootDir), violatingReport);

    expect(runCheck([rootDir], output)).toBe(1);
    expect(logs).toContain("    - todo-edit.removed");
  });

  it("exits with 1 when the reporter has not written a report", () => {
    expect(runCheck([rootDir], output)).toBe(1);
    expect(errors[0]).toContain("was not found");
  });

  it("prints the usage with --help", () => {
    expect(runCheck(["--help"], output)).toBe(0);
    expect(logs[0]).toContain("Usage: spec-contract");
  });
});
