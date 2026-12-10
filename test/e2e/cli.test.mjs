// Runs the built package the way a project uses it: vitest with the reporter,
// then the spec-contract command on the report.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));
const fixture = fileURLToPath(new URL("fixture", import.meta.url));
const vitest = join(root, "node_modules", "vitest", "vitest.mjs");
const cli = join(root, "dist", "cli.js");
const tsc = join(root, "node_modules", "typescript", "bin", "tsc");

// `it(name, { meta }, fn)` needs vitest 4.1 or later.
const [major, minor] = JSON.parse(
  readFileSync(join(root, "node_modules", "vitest", "package.json"), "utf8"),
)
  .version.split(".")
  .map(Number);
const supportsTestMeta = major > 4 || (major === 4 && minor >= 1);

let project = "";

before(() => {
  // Copy the fixture into the package, so `spec-contract` resolves to the
  // built package itself, and the report does not land in the repository.
  project = mkdtempSync(join(root, "test", "e2e", ".tmp-"));
  cpSync(fixture, project, { recursive: true });
});

after(() => {
  rmSync(project, { force: true, recursive: true });
});

const run = (command, args) =>
  spawnSync(process.execPath, [command, ...args], {
    cwd: project,
    encoding: "utf8",
  });

test("reports an uncovered case and fails the check", () => {
  const vitestRun = run(vitest, ["run"]);
  assert.equal(vitestRun.status, 0, vitestRun.stderr);
  assert.match(vitestRun.stdout, /Uncovered:\s+1/);

  const check = run(cli, ["."]);
  assert.equal(check.status, 1);
  assert.match(check.stdout, /todo-edit\.save\.ok: When save the todo/);
});

test(
  "generates a test file the coverage check accepts",
  { skip: !supportsTestMeta && "needs vitest 4.1 or later" },
  () => {
    const specFile = join("src", "todo-edit", "spec.ts");
    const sync = run(cli, ["sync", specFile]);
    assert.equal(sync.status, 0, sync.stderr);
    assert.match(sync.stdout, /\+ todo-edit\.save\.ok/);

    // The skeleton typechecks: `meta.specContractCaseId` is typed.
    const typecheck = run(tsc, ["-p", "."]);
    assert.equal(typecheck.status, 0, typecheck.stdout);

    assert.equal(run(cli, ["sync", specFile, "--check"]).status, 0);

    assert.equal(run(vitest, ["run"]).status, 0);
    const check = run(cli, []);
    assert.equal(check.status, 0, check.stdout);
    assert.match(check.stdout, /All spec cases are covered!/);
  },
);
