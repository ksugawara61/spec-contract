// Runs the built package the way a project uses it: Playwright with
// scenarioTest and the scenario coverage reporter. Needs a Chromium that
// Playwright can launch (`playwright install chromium`, or
// SPEC_CONTRACT_CHROMIUM_PATH).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));
const fixture = fileURLToPath(new URL("fixture", import.meta.url));
const playwright = join(root, "node_modules", "@playwright", "test", "cli.js");
const tsc = join(root, "node_modules", "typescript", "bin", "tsc");

let project = "";

before(() => {
  // Copy the fixture into the package, so `spec-contract` resolves to the
  // built package itself, and the report does not land in the repository.
  project = mkdtempSync(join(root, "test", "e2e-playwright", ".tmp-"));
  cpSync(fixture, project, { recursive: true });
  // Playwright resolves a reporter from node_modules, where self-reference
  // does not reach, so link the package in as a project would install it.
  mkdirSync(join(project, "node_modules"));
  symlinkSync(root, join(project, "node_modules", "spec-contract"), "dir");
});

after(() => {
  rmSync(project, { force: true, recursive: true });
});

const run = (command, args) =>
  spawnSync(process.execPath, [command, ...args], {
    cwd: project,
    encoding: "utf8",
  });

test("typechecks the phases against the scenario", () => {
  const typecheck = run(tsc, ["-p", "."]);
  assert.equal(typecheck.status, 0, typecheck.stdout);
});

test("names the test with the description and fails on an uncovered scenario", () => {
  const result = run(playwright, ["test"]);
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout, /open a post from the list/);
  assert.match(result.stdout, /1 passed/);
  assert.match(
    result.stdout,
    /write-post: write a new post \/ Given the editor is open \/ When publish the post \/ Then the post is in the list/,
  );

  const report = JSON.parse(
    readFileSync(join(project, "coverage", "scenario-coverage.json"), "utf8"),
  );
  assert.deepEqual(report.satisfied, ["read-post"]);
  assert.deepEqual(report.uncovered, ["write-post"]);
});

test("runs every phase as a step named with its sentence", () => {
  const result = run(playwright, ["test", "--reporter=json"]);
  const [spec] = JSON.parse(result.stdout).suites[0].specs;
  assert.equal(spec.title, "open a post from the list");
  const steps = spec.tests[0].results[0].steps.map((step) => step.title);
  assert.deepEqual(steps, [
    "Given the post list is open",
    "When open the first post",
    "Then the post's title is shown",
    "When go back to the list",
    "Then the list is shown",
    "And the post is marked as read",
  ]);
});

test("checks only the scenarios next to the tests that ran in related mode", () => {
  const result = run(playwright, [
    "test",
    "-c",
    "playwright.related.config.mjs",
  ]);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /Scenario files: 1/);
  assert.match(result.stdout, /All declared scenarios are covered!/);
});

test("passes once every scenario has a passing test", () => {
  rmSync(join(project, "src", "write-post"), { force: true, recursive: true });
  const result = run(playwright, ["test"]);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /All declared scenarios are covered!/);
});
