// Runs oxlint with the built plugin, the way a project loads it with jsPlugins.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));
const oxlint = join(root, "node_modules", "oxlint", "bin", "oxlint");
const plugin = join(root, "dist", "lint.js");

const rules = [
  "no-event-in-yields",
  "no-expect-in-given-when",
  "no-raw-vitest-test",
  "no-waiting-in-when",
  "use-expression-when",
];

const source = `import { it } from "vitest";
specIt(spec, "a", {
  given: { desc: "g", run: () => { expect(1).toBe(1); } },
  when: { desc: "w", run: async () => { await screen.findByText("x"); } },
  yields: { desc: "y", run: () => { fireEvent.click(a); } },
});
`;

let project = "";

before(() => {
  project = mkdtempSync(join(root, "test", "e2e", ".tmp-"));
  writeFileSync(join(project, "sample.test.tsx"), source);
});

after(() => {
  rmSync(project, { force: true, recursive: true });
});

const lint = (settings) => {
  writeFileSync(
    join(project, ".oxlintrc.json"),
    JSON.stringify({
      jsPlugins: [plugin],
      rules: Object.fromEntries(
        rules.map((rule) => [`spec-contract/${rule}`, "error"]),
      ),
      settings,
    }),
  );
  return spawnSync(
    process.execPath,
    [oxlint, "-c", ".oxlintrc.json", "-f", "json", "sample.test.tsx"],
    { cwd: project, encoding: "utf8" },
  );
};

const reportedRules = (stdout) =>
  JSON.parse(stdout)
    .diagnostics.map(({ code }) => code)
    .filter((code) => code.startsWith("spec-contract("))
    .toSorted();

test("oxlint の jsPlugins から読み込むと 5 つのルールがそれぞれ報告する", () => {
  const result = lint({});
  assert.equal(result.status, 1, result.stderr);
  assert.deepEqual(
    reportedRules(result.stdout),
    rules.map((rule) => `spec-contract(${rule})`),
  );
});

test('settings["spec-contract"].locale が ja なら日本語で報告する', () => {
  const result = lint({ "spec-contract": { locale: "ja" } });
  const messages = JSON.parse(result.stdout).diagnostics.map(
    ({ message }) => message,
  );
  assert.ok(
    messages.includes(
      "given 内で expect を呼ぶことは禁止されています。given は前提の構築だけを行い、検証は yields に移してください。",
    ),
    messages.join("\n"),
  );
});
