// Runs the built package the way a project uses it: vitest with the reporter,
// then the spec-contract command on the report.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));
const fixture = fileURLToPath(new URL("fixture", import.meta.url));
const vitest = join(root, "node_modules", "vitest", "vitest.mjs");
const cli = join(root, "dist", "cli.js");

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

test("passes the check once every case has a passing test", () => {
  rmSync(join(project, "src", "todo-edit"), { recursive: true });
  assert.equal(run(vitest, ["run"]).status, 0);

  const check = run(cli, []);
  assert.equal(check.status, 0, check.stdout);
  assert.match(check.stdout, /All spec cases are covered!/);
});
