import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { SyncStyle } from "../../domain/sync/types.ts";
import { readDeclaredSpecs } from "../../infra/source/spec-source.ts";
import { runSync } from "./run-sync.ts";
import { syncTestFile } from "./sync-test-file.ts";

const specSource = `import { defineSpec } from "spec-contract";

export const spec = defineSpec("todo-add", {
  "render.form": {
    when: "open the add screen",
    yields: "a form is shown",
  },
  "submit.ok": {
    given: "a title is entered",
    when: "submit the form",
    yields: ["the todo is created", "the screen goes back"],
  },
});
`;

const specs = readDeclaredSpecs("spec.ts", specSource);

const sync = (source: string | undefined, style?: SyncStyle) =>
  syncTestFile(
    specs,
    source === undefined ? undefined : { fileName: "test.ts", source },
    style,
  );

const generated = `import { describe, it } from "vitest";

describe("TodoAdd", () => {
  it("when open the add screen, then a form is shown", { meta: { specContractCaseId: "todo-add.render.form" } }, () => {
    // When open the add screen
    // Then a form is shown
  });

  it("given a title is entered, when submit the form, then the todo is created and the screen goes back", { meta: { specContractCaseId: "todo-add.submit.ok" } }, () => {
    // Given a title is entered
    // When submit the form
    // Then the todo is created
    // And the screen goes back
  });
});
`;

describe("readDeclaredSpecs", () => {
  it("reads the feature id and every case without running the file", () => {
    expect(specs).toEqual([
      {
        cases: [
          {
            key: "render.form",
            specCase: {
              when: "open the add screen",
              yields: "a form is shown",
            },
            specId: "todo-add.render.form",
          },
          {
            key: "submit.ok",
            specCase: {
              given: "a title is entered",
              when: "submit the form",
              yields: ["the todo is created", "the screen goes back"],
            },
            specId: "todo-add.submit.ok",
          },
        ],
        featureId: "todo-add",
      },
    ]);
  });

  it("rejects a sentence that is not a literal", () => {
    expect(() =>
      readDeclaredSpecs(
        "spec.ts",
        `const when = "x";\nexport const spec = defineSpec("a", { b: { when, yields: "y" } });`,
      ),
    ).toThrow('a.b): "when" and "yields" are required literals');
  });
});

describe("syncTestFile", () => {
  it("writes a new test file with a skeleton for every case", () => {
    const { content, plan } = sync(undefined);

    expect(content).toBe(generated);
    expect(plan.added.map(({ specId }) => specId)).toEqual([
      "todo-add.render.form",
      "todo-add.submit.ok",
    ]);
  });

  it("names the describe block from the option", () => {
    expect(
      sync(undefined, { describe: "<TodoAdd />", locale: "en" }).content,
    ).toContain('describe("<TodoAdd />", () => {');
  });

  it("changes nothing when the file is in step", () => {
    const { content, plan } = sync(generated);

    expect(content).toBeUndefined();
    expect(plan).toEqual({ added: [], removed: [], renamed: [] });
  });

  it("adds a skeleton for a new case at the end of the describe block", () => {
    const withoutSubmit = generated.replace(
      /\n\n {2}it\("given[\s\S]*?\n {2}\}\);/,
      "",
    );

    expect(sync(withoutSubmit).content).toBe(generated);
  });

  it("renames a test whose case changed, and keeps a body that was filled in", () => {
    const filled = generated
      .replace(
        "when open the add screen, then a form is shown",
        "when open, then shown",
      )
      .replace(
        "    // When open the add screen\n    // Then a form is shown\n",
        "    render();\n    expect(form()).toBeVisible();\n",
      );

    const { content, plan } = sync(filled);

    expect(plan.renamed.map(({ test }) => test.specId)).toEqual([
      "todo-add.render.form",
    ]);
    expect(content).toContain(
      'it("when open the add screen, then a form is shown", { meta: { specContractCaseId: "todo-add.render.form" } }, () => {\n    render();',
    );
  });

  it("rewrites the comments of a renamed test that is still a skeleton", () => {
    const stale = generated
      .replace(
        "when open the add screen, then a form is shown",
        "when open, then shown",
      )
      .replace("    // When open the add screen\n", "    // When open\n");

    expect(sync(stale).content).toBe(generated);
  });

  it("removes a test whose case is no longer declared", () => {
    const extra = generated.replace(
      "\n});\n",
      '\n\n  it("old", { meta: { specContractCaseId: "todo-add.old" } }, () => {\n    expect(1).toBe(1);\n  });\n});\n',
    );

    const { content, plan } = sync(extra);

    expect(plan.removed.map(({ specId }) => specId)).toEqual(["todo-add.old"]);
    expect(content).toBe(generated);
  });

  it("leaves tests without the meta alone", () => {
    const withHelper = generated.replace(
      "\n});\n",
      '\n\n  it("a helper test", () => {});\n});\n',
    );

    expect(sync(withHelper).content).toBeUndefined();
  });

  it("words titles and comments in Japanese with the ja locale", () => {
    const [ja] = readDeclaredSpecs(
      "spec.ts",
      `export const spec = defineSpec("todo-add", {
        "submit.ok": {
          given: "タイトルを入力済み",
          when: "フォームを送信する",
          yields: ["やることが作成される", "前の画面に戻る"],
        },
      });`,
    );

    expect(syncTestFile(ja ? [ja] : [], undefined, { locale: "ja" }).content)
      .toBe(`import { describe, it } from "vitest";

describe("TodoAdd", () => {
  it("タイトルを入力済みの状態で、フォームを送信すると、やることが作成される、前の画面に戻る", { meta: { specContractCaseId: "todo-add.submit.ok" } }, () => {
    // 前提: タイトルを入力済み
    // 操作: フォームを送信する
    // 結果: やることが作成される
    // 結果: 前の画面に戻る
  });
});
`);
  });

  it("renames every test when the locale changes", () => {
    expect(
      sync(generated, { locale: "ja" }).plan.renamed.map(
        ({ test }) => test.specId,
      ),
    ).toEqual(["todo-add.render.form", "todo-add.submit.ok"]);
  });

  it("adds a describe block and the missing vitest import to a file without one", () => {
    const { content } = sync('import { expect } from "vitest";\n');

    expect(content).toBe(
      generated.replace("{ describe, it }", "{ expect, describe, it }"),
    );
  });
});

describe("runSync", () => {
  let rootDir = "";
  let logs: string[] = [];
  let errors: string[] = [];
  const output = {
    error: (line: string) => errors.push(line),
    log: (line: string) => logs.push(line),
  };

  beforeEach(() => {
    rootDir = mkdtempSync(join(tmpdir(), "spec-contract-sync-"));
    mkdirSync(join(rootDir, "todo-add"));
    writeFileSync(join(rootDir, "todo-add", "spec.ts"), specSource);
    logs = [];
    errors = [];
  });

  afterEach(() => {
    rmSync(rootDir, { force: true, recursive: true });
  });

  const specFile = () => join(rootDir, "todo-add", "spec.ts");
  const testFile = (name = "test.ts") => join(rootDir, "todo-add", name);

  it("writes the test file next to the spec file", () => {
    expect(runSync([specFile()], output)).toBe(0);
    expect(readFileSync(testFile(), "utf8")).toBe(generated);
    expect(logs).toContain("  + todo-add.render.form");
  });

  it("updates test.tsx when it exists", () => {
    writeFileSync(
      testFile("test.tsx"),
      generated.replace(/\n\n {2}it\("given[\s\S]*?\n {2}\}\);/, ""),
    );

    expect(runSync([specFile()], output)).toBe(0);
    expect(readFileSync(testFile("test.tsx"), "utf8")).toBe(generated);
  });

  it("--check writes nothing and exits with 1 when the file is out of step", () => {
    expect(runSync([specFile(), "--check"], output)).toBe(1);
    expect(existsSync(testFile())).toBe(false);
    expect(errors.at(-1)).toContain("Run `spec-contract sync`");
  });

  it("--check exits with 0 when the file is in step", () => {
    writeFileSync(testFile(), generated);

    expect(runSync([specFile(), "--check"], output)).toBe(0);
    expect(logs).toEqual([`${testFile()}: in step`]);
  });

  it("--locale ja writes Japanese titles", () => {
    expect(runSync([specFile(), "--locale", "ja"], output)).toBe(0);
    expect(readFileSync(testFile(), "utf8")).toContain(
      'it("open the add screenと、a form is shown"',
    );
  });

  it("rejects an unknown locale", () => {
    expect(runSync([specFile(), "--locale", "fr"], output)).toBe(1);
    expect(errors[0]).toContain("unknown locale fr");
  });

  it("exits with 1 without a spec file", () => {
    expect(runSync([], output)).toBe(1);
    expect(errors[0]).toContain("no spec file given");
  });
});
