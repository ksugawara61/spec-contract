/**
 * `spec-contract sync`: keeps a plain vitest test file in step with a spec
 * file. Every declared case gets one `it` whose options carry the case's spec
 * id in `meta`, and whose body starts as `// Given …` comments for a person or
 * a coding agent to fill in.
 *
 * - A case without a test gets a skeleton.
 * - A test whose title no longer matches its case is renamed. A body that
 *   still holds only comments gets the new comments too.
 * - A test whose spec id is no longer declared is removed.
 *
 * With `--check` nothing is written, and any of these exits with 1.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { SPEC_META_KEY } from "./meta.ts";
import {
  phaseLinesOf,
  SYNC_LOCALES,
  type SyncLocale,
  testTitleOf,
} from "./sentence.ts";
import {
  type DeclaredCase,
  type DeclaredSpec,
  readDeclaredSpecs,
} from "./spec-source.ts";
import {
  type DescribeBlock,
  type ManagedTest,
  readTestSource,
  type TestSource,
} from "./test-source.ts";

export type SyncOutput = {
  log: (line: string) => void;
  error: (line: string) => void;
};

export type SyncPlan = {
  added: DeclaredCase[];
  renamed: { test: ManagedTest; declared: DeclaredCase }[];
  removed: ManagedTest[];
};

type SyncOptions = {
  check: boolean;
  describe: string | undefined;
  locale: SyncLocale;
  testFileName: string | undefined;
  specFiles: string[];
};

type Edit = { start: number; end: number; text: string };

export const SYNC_USAGE = `Usage: spec-contract sync <spec-file ...> [--check] [--locale en|ja] [--test <file-name>] [--describe <name>]

Writes the test file next to each spec file (test.ts, or test.tsx when it
exists) with one \`it\` per declared case, and keeps it in step: adds tests
for new cases, renames tests whose case changed, and removes tests whose case
is gone. Tests are matched by meta.${SPEC_META_KEY}.

  --check            write nothing, and exit with 1 when the file is not in step
  --locale en|ja     the language of the test titles and comments (default: en)
  --test <file-name> the test file's name, next to the spec file
  --describe <name>  the describe name for a new block (default: the feature
                     id in PascalCase, such as TodoAdd for todo-add)`;

const pascalCase = (featureId: string): string =>
  featureId
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((word) => word[0]?.toUpperCase() + word.slice(1))
    .join("");

export type SyncStyle = {
  /** The describe name for a new block. Defaults to the feature id in PascalCase */
  describe?: string;
  locale: SyncLocale;
};

const renderTest = (
  { specCase, specId }: DeclaredCase,
  indent: string,
  { locale }: SyncStyle,
) =>
  [
    `${indent}it(${JSON.stringify(testTitleOf(specCase, locale))}, { meta: { ${SPEC_META_KEY}: ${JSON.stringify(specId)} } }, () => {`,
    ...phaseLinesOf(specCase, locale).map((line) => `${indent}  ${line}`),
    `${indent}});`,
  ].join("\n");

const renderDescribe = (
  name: string,
  cases: DeclaredCase[],
  style: SyncStyle,
) =>
  [
    `describe(${JSON.stringify(name)}, () => {`,
    cases.map((declared) => renderTest(declared, "  ", style)).join("\n\n"),
    "});",
  ].join("\n");

export const planSync = (
  specs: DeclaredSpec[],
  tests: ManagedTest[],
  locale: SyncLocale,
): SyncPlan => {
  const declared = specs.flatMap(({ cases }) => cases);
  const declaredById = new Map(declared.map((item) => [item.specId, item]));
  const testedIds = new Set(tests.map(({ specId }) => specId));
  return {
    added: declared.filter(({ specId }) => !testedIds.has(specId)),
    removed: tests.filter(({ specId }) => !declaredById.has(specId)),
    renamed: tests.flatMap((test) => {
      const item = declaredById.get(test.specId);
      return item === undefined ||
        testTitleOf(item.specCase, locale) === test.title
        ? []
        : [{ declared: item, test }];
    }),
  };
};

const lineStartOf = (source: string, offset: number) =>
  source.lastIndexOf("\n", offset - 1) + 1;

const renameEdits = (
  source: string,
  { declared, test }: SyncPlan["renamed"][number],
  locale: SyncLocale,
): Edit[] => {
  const title: Edit = {
    ...test.titleRange,
    text: JSON.stringify(testTitleOf(declared.specCase, locale)),
  };
  if (!test.isSkeleton) return [title];
  const indent = /^[ \t]*/.exec(
    source.slice(lineStartOf(source, test.statementRange.start)),
  )?.[0];
  const lines = phaseLinesOf(declared.specCase, locale).map(
    (line) => `${indent}  ${line}`,
  );
  return [
    title,
    { ...test.bodyRange, text: `\n${lines.join("\n")}\n${indent}` },
  ];
};

const removeEdit = (source: string, test: ManagedTest): Edit => {
  const start = lineStartOf(source, test.statementRange.start);
  const lineEnd = source.indexOf("\n", test.statementRange.end);
  const end = lineEnd === -1 ? source.length : lineEnd + 1;
  // Also drop the blank line the test leaves behind.
  const blankBefore =
    start > 0 &&
    source.slice(lineStartOf(source, start - 1), start).trim() === "";
  return {
    end,
    start: blankBefore ? lineStartOf(source, start - 1) : start,
    text: "",
  };
};

/** The describe a new case goes into: the one testing its feature, else one named for it, else the first */
const targetDescribe = (
  describes: DescribeBlock[],
  featureId: string,
  name: string,
): DescribeBlock | undefined =>
  describes.find(({ specIds }) =>
    specIds.some((id) => id.startsWith(`${featureId}.`)),
  ) ??
  describes.find((describe) => describe.name === name) ??
  describes[0];

const insertEdit = (
  source: string,
  describe: DescribeBlock,
  cases: DeclaredCase[],
  style: SyncStyle,
): Edit => {
  const tests = cases
    .map((declared) => renderTest(declared, `${describe.indent}  `, style))
    .join("\n\n");
  const lineStart = lineStartOf(source, describe.closingBrace);
  const onOwnLine =
    source.slice(lineStart, describe.closingBrace).trim() === "";
  const hasTests =
    source.slice(describe.openingBrace + 1, lineStart).trim() !== "";
  return onOwnLine
    ? {
        end: lineStart,
        start: lineStart,
        text: `${hasTests ? "\n" : ""}${tests}\n`,
      }
    : {
        end: describe.closingBrace,
        start: describe.closingBrace,
        text: `\n${tests}\n${describe.indent}`,
      };
};

const importEdit = (
  testSource: TestSource,
  needed: string[],
): Edit | undefined => {
  const { vitestImport } = testSource;
  const missing = needed.filter((name) => !vitestImport?.names.includes(name));
  if (missing.length === 0 || vitestImport?.specifiersRange === undefined) {
    // No import from vitest: the project uses vitest's globals.
    return undefined;
  }
  return {
    end: vitestImport.specifiersRange.end,
    start: vitestImport.specifiersRange.end,
    text: missing.map((name) => `, ${name}`).join(""),
  };
};

const addEdits = (
  source: string,
  testSource: TestSource,
  specs: DeclaredSpec[],
  added: DeclaredCase[],
  style: SyncStyle,
): Edit[] => {
  const addedIds = new Set(added.map(({ specId }) => specId));
  const edits: Edit[] = [];
  let createsDescribe = false;
  for (const spec of specs) {
    const cases = spec.cases.filter(({ specId }) => addedIds.has(specId));
    if (cases.length === 0) continue;
    const name = style.describe ?? pascalCase(spec.featureId);
    const describe = targetDescribe(testSource.describes, spec.featureId, name);
    if (describe === undefined) {
      createsDescribe = true;
      edits.push({
        end: source.length,
        start: source.length,
        text: `${source.endsWith("\n") ? "" : "\n"}\n${renderDescribe(name, cases, style)}\n`,
      });
    } else {
      edits.push(insertEdit(source, describe, cases, style));
    }
  }
  const imports = importEdit(
    testSource,
    createsDescribe ? ["describe", "it"] : ["it"],
  );
  return imports === undefined ? edits : [imports, ...edits];
};

const applyEdits = (source: string, edits: Edit[]): string =>
  edits
    .toSorted((a, b) => b.start - a.start || b.end - a.end)
    .reduce(
      (text, { end, start, text: replacement }) =>
        text.slice(0, start) + replacement + text.slice(end),
      source,
    );

/** The test file's content after the sync, or undefined when nothing changes */
export const syncTestFile = (
  specs: DeclaredSpec[],
  current: { fileName: string; source: string } | undefined,
  style: SyncStyle = { locale: "en" },
): { plan: SyncPlan; content: string | undefined } => {
  if (current === undefined) {
    const plan = planSync(specs, [], style.locale);
    const blocks = specs
      .filter(({ cases }) => cases.length > 0)
      .map(({ cases, featureId }) =>
        renderDescribe(style.describe ?? pascalCase(featureId), cases, style),
      );
    return {
      content: `import { describe, it } from "vitest";\n\n${blocks.join("\n\n")}\n`,
      plan,
    };
  }
  const testSource = readTestSource(current.fileName, current.source);
  const plan = planSync(specs, testSource.tests, style.locale);
  const edits = [
    ...plan.renamed.flatMap((renamed) =>
      renameEdits(current.source, renamed, style.locale),
    ),
    ...plan.removed.map((test) => removeEdit(current.source, test)),
    ...addEdits(current.source, testSource, specs, plan.added, style),
  ];
  return {
    content: edits.length === 0 ? undefined : applyEdits(current.source, edits),
    plan,
  };
};

const parseArgs = (args: string[]): SyncOptions | string => {
  const options: SyncOptions = {
    check: false,
    describe: undefined,
    locale: "en",
    specFiles: [],
    testFileName: undefined,
  };
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i] ?? "";
    if (arg === "--check") options.check = true;
    else if (arg === "--test" || arg === "--describe" || arg === "--locale") {
      const value = args[i + 1];
      if (value === undefined) return `${arg} needs a value`;
      if (arg === "--test") options.testFileName = value;
      else if (arg === "--describe") options.describe = value;
      else {
        const locale = SYNC_LOCALES.find((item) => item === value);
        if (locale === undefined) return `unknown locale ${value}`;
        options.locale = locale;
      }
      i += 1;
    } else if (arg.startsWith("-")) return `unknown option ${arg}`;
    else options.specFiles.push(arg);
  }
  return options.specFiles.length === 0 ? "no spec file given" : options;
};

const testFileOf = (specFile: string, testFileName: string | undefined) => {
  const dir = dirname(specFile);
  if (testFileName !== undefined) return join(dir, testFileName);
  const tsx = join(dir, "test.tsx");
  return existsSync(tsx) ? tsx : join(dir, "test.ts");
};

const planLines = (plan: SyncPlan): string[] => [
  ...plan.added.map(({ specId }) => `  + ${specId}`),
  ...plan.renamed.map(({ test }) => `  ~ ${test.specId} (renamed)`),
  ...plan.removed.map(({ specId }) => `  - ${specId}`),
];

/** Runs `spec-contract sync` and returns the exit code */
export const runSync = (args: string[], output: SyncOutput): number => {
  if (args.includes("--help") || args.includes("-h")) {
    output.log(SYNC_USAGE);
    return 0;
  }
  const options = parseArgs(args);
  if (typeof options === "string") {
    output.error(`spec-contract sync: ${options}\n\n${SYNC_USAGE}`);
    return 1;
  }

  let outOfStep = false;
  for (const specFile of options.specFiles) {
    const testFile = testFileOf(specFile, options.testFileName);
    try {
      const specs = readDeclaredSpecs(
        basename(specFile),
        readFileSync(specFile, "utf8"),
      );
      const current = existsSync(testFile)
        ? {
            fileName: basename(testFile),
            source: readFileSync(testFile, "utf8"),
          }
        : undefined;
      const { content, plan } = syncTestFile(specs, current, {
        describe: options.describe,
        locale: options.locale,
      });
      if (content === undefined) {
        output.log(`${testFile}: in step`);
        continue;
      }
      outOfStep = true;
      output.log(`${testFile}:${current === undefined ? " (new file)" : ""}`);
      for (const line of planLines(plan)) output.log(line);
      if (!options.check) writeFileSync(testFile, content);
    } catch (error) {
      output.error(error instanceof Error ? error.message : String(error));
      return 1;
    }
  }
  if (options.check && outOfStep) {
    output.error("\nRun `spec-contract sync` to bring the test files in step.");
    return 1;
  }
  return 0;
};
