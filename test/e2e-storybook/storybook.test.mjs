// Runs the built package the way a project uses it: Storybook stories whose
// play is written with specPlay, run by @storybook/addon-vitest beside plain
// vitest tests, then the spec-contract command on the report.
// The browser-mode test needs a Chromium that Playwright can launch
// (`playwright install chromium`, or SPEC_CONTRACT_CHROMIUM_PATH).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const root = fileURLToPath(new URL("../..", import.meta.url));
const fixture = fileURLToPath(new URL("fixture", import.meta.url));
const vitest = join(root, "node_modules", "vitest", "vitest.mjs");
const cli = join(root, "dist", "cli.js");
const tsc = join(root, "node_modules", "typescript", "bin", "tsc");

const chromiumPath =
  process.env.SPEC_CONTRACT_CHROMIUM_PATH || chromium.executablePath();

let project = "";

before(() => {
  // Copy the fixture into the package, so the Storybook packages resolve from
  // its node_modules, and the report does not land in the repository.
  project = mkdtempSync(join(root, "test", "e2e-storybook", ".tmp-"));
  cpSync(fixture, project, { recursive: true });
  // Vite resolves the stories' imports from node_modules, where
  // self-reference does not reach, so link the package in.
  mkdirSync(join(project, "node_modules"));
  symlinkSync(root, join(project, "node_modules", "spec-contract"), "dir");
});

after(() => {
  rmSync(project, { force: true, recursive: true });
});

const run = (command, args, env = {}) =>
  spawnSync(process.execPath, [command, ...args], {
    cwd: project,
    encoding: "utf8",
    env: { ...process.env, STORYBOOK_DISABLE_TELEMETRY: "1", ...env },
  });

const readReport = () =>
  JSON.parse(
    readFileSync(join(project, "coverage", "spec-coverage.json"), "utf8"),
  );

test("typechecks the play phases against the spec and the story", () => {
  const typecheck = run(tsc, ["-p", "."]);
  assert.equal(typecheck.status, 0, typecheck.stdout);
});

test("counts stories and specIt tests together, and fails the check on an uncovered case", () => {
  const vitestRun = run(vitest, ["run"]);
  assert.equal(vitestRun.status, 0, vitestRun.stdout + vitestRun.stderr);

  assert.deepEqual(readReport().satisfied, [
    "todo-add.render.form",
    "todo-add.submit.ok",
    "todo-count.count.open",
  ]);
  const check = run(cli, ["."]);
  assert.equal(check.status, 1);
  assert.match(check.stdout, /todo-add\.submit\.empty: When submit without/);
});

test("related mode checks the spec file next to the stories that ran", () => {
  const vitestRun = run(vitest, ["run", "--project", "storybook"], {
    SPEC_CONTRACT_MODE: "related",
  });
  assert.equal(vitestRun.status, 0, vitestRun.stdout + vitestRun.stderr);

  const report = readReport();
  assert.deepEqual(report.specFiles, [
    join(project, "src", "todo-add", "spec.ts"),
  ]);
  assert.deepEqual(report.uncovered, ["todo-add.submit.empty"]);
});

test(
  "covers the cases the same way when the stories run in a browser",
  { skip: !existsSync(chromiumPath) && "needs Chromium" },
  () => {
    const vitestRun = run(vitest, ["run", "--project", "storybook"], {
      SPEC_CONTRACT_BROWSER: "1",
      SPEC_CONTRACT_CHROMIUM_PATH: chromiumPath,
    });
    assert.equal(vitestRun.status, 0, vitestRun.stdout + vitestRun.stderr);
    assert.match(vitestRun.stdout, /storybook \(chromium\)/);

    assert.deepEqual(readReport().satisfied, [
      "todo-add.render.form",
      "todo-add.submit.ok",
    ]);
  },
);

test("leaves the case of a story whose play fails uncovered", () => {
  const stories = join(project, "src", "todo-add", "stories.tsx");
  writeFileSync(
    stories,
    readFileSync(stories, "utf8").replace(
      "toHaveBeenCalledWith(title)",
      'toHaveBeenCalledWith("egg")',
    ),
  );

  const vitestRun = run(vitest, ["run", "--project", "storybook"]);
  assert.equal(vitestRun.status, 1);

  assert.deepEqual(readReport().satisfied, ["todo-add.render.form"]);
  const check = run(cli, ["."]);
  assert.equal(check.status, 1);
  assert.match(check.stdout, /todo-add\.submit\.ok: Given a title is entered/);
});
