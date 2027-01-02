import type { FileContractOptions } from "eslint-plugin-file-contract";
import { defineConfig } from "oxlint";

/**
 * src のレイヤー構成。上の層から下の層にだけ依存してよい。
 *
 * - 入口: src/index.ts・vitest.ts・reporter.ts・storybook.ts・playwright.ts・playwright-reporter.ts・lint.ts・cli.ts。
 *   package.json の exports / bin そのもの。下の層の関数を公開 API の名前で export するだけ
 * - runner: vitest・Storybook・Playwright とつなぐ部分（specIt・specPlay・scenarioTest・reporter）。
 *   runner/vitest は vitest だけ、runner/playwright は Playwright だけを使う。
 *   runner/storybook は何も import しない（play の context は型引数で受け取る）
 * - usecase: CLI と reporter が使う処理の流れ（check・sync・coverage）。infra と domain を使う
 * - infra: fs と oxc-parser とのやりとり。domain を使う。oxc-parser は infra/source だけ
 *   （vitest の入口から辿れる経路に parser を入れないため。usecase/coverage/declared-scenarios.ts は Playwright reporter 専用）
 * - domain: 型と純粋なロジック。外部の module を使わない（index.ts が bundler-safe でいられる）
 * - lint: spec-contract/lint のルール。@oxlint/plugins の型だけを使い、ほかの層を import しない
 *
 * 各層は src/<層>/<領域>/<file> の深さに固定する（allowed-files）。
 * 深さが決まっているので、相対パスの glob だけで依存の向きを書ける。
 */

const sameLayer = [{ from: "./*.ts" }, { from: "../*/*.ts" }];
const domain = [{ from: "../../domain/*/*.ts" }];
const infra = [{ from: "../../infra/*/*.ts" }];
const usecase = [{ from: "../../usecase/*/*.ts" }];

/**
 * サイズの上限。空行とコメントは数えない（JSDoc を削って上限に収める方向に働かせないため）。
 *
 * - ファイル 200 行: 1 ファイル 1 つの関心に収まる大きさ。超えたら同じ層の別ファイルに分ける
 * - 関数 40 行: 1 画面で読める大きさ。reporter のような factory は handler を外に出す
 * - 認知的複雑度 10: ネストした分岐を数える。CLI の引数解析のような if の連なりを分けさせる
 */
const MAX_LINES = { max: 200, skipBlankLines: true, skipComments: true };
const MAX_LINES_PER_FUNCTION = {
  max: 40,
  skipBlankLines: true,
  skipComments: true,
};
const COGNITIVE_COMPLEXITY = 10;

/** 循環的複雑度 10: McCabe の元の推奨値。分岐の数（テストで通すべき経路の数）を抑える */
const COMPLEXITY = 10;

/** テストは fixture の文字列が長くなるので、ファイルの上限を緩め、関数の上限は付けない */
const TEST_MAX_LINES = { max: 300, skipBlankLines: true, skipComments: true };

const anyExport: FileContractOptions["exports"] = [
  { kind: "function" },
  { kind: "constant" },
  { kind: "type" },
];

const contract = (
  options: Omit<FileContractOptions, "locale">,
): ["error", FileContractOptions] => [
  "error",
  {
    cognitiveComplexity: COGNITIVE_COMPLEXITY,
    declarations: ["function", "constant", "type"],
    exports: anyExport,
    locale: "ja",
    maxLines: MAX_LINES,
    maxLinesPerFunction: MAX_LINES_PER_FUNCTION,
    ...options,
  },
];

const tests = ["src/**/*.test.ts"];

/** vitest の型を広げる `declare module` だけのファイル。契約の対象外 */
const vitestMeta = "src/vitest-meta.ts";

const layerOverrides = [
  {
    excludeFiles: tests,
    files: ["src/domain/**"],
    rules: {
      "file-contract/file-contract": contract({
        imports: sameLayer,
        role: "domain",
      }),
    },
  },
  {
    excludeFiles: tests,
    files: ["src/infra/**"],
    rules: {
      "file-contract/file-contract": contract({
        imports: [
          { from: "node:fs" },
          { from: "node:path" },
          ...sameLayer,
          ...domain,
        ],
        role: "infra",
      }),
    },
  },
  {
    excludeFiles: tests,
    files: ["src/infra/source/**"],
    rules: {
      "file-contract/file-contract": contract({
        imports: [{ from: "oxc-parser" }, { from: "./*.ts" }, ...domain],
        role: "infra/source（oxc-parser を使うのはここだけ）",
      }),
    },
  },
  {
    excludeFiles: tests,
    files: ["src/usecase/**"],
    rules: {
      "file-contract/file-contract": contract({
        imports: [{ from: "node:path" }, ...sameLayer, ...domain, ...infra],
        role: "usecase",
      }),
    },
  },
  {
    excludeFiles: tests,
    files: ["src/lint/**"],
    rules: {
      "file-contract/file-contract": contract({
        imports: [
          { from: "@oxlint/plugins", typeOnly: true },
          { from: "./*.ts" },
        ],
        role: "lint",
      }),
    },
  },
  {
    excludeFiles: tests,
    files: ["src/runner/vitest/**"],
    rules: {
      "file-contract/file-contract": contract({
        imports: [
          { from: "vitest", names: ["it"] },
          { from: "vitest/node", typeOnly: true },
          { from: "node:path" },
          { from: "./*.ts" },
          ...domain,
          ...usecase,
        ],
        role: "runner/vitest",
      }),
    },
  },
  {
    excludeFiles: tests,
    files: ["src/runner/storybook/**"],
    rules: {
      "file-contract/file-contract": contract({
        imports: [{ from: "./*.ts" }, ...domain],
        role: "runner/storybook（Storybook を import しない）",
      }),
    },
  },
  {
    excludeFiles: tests,
    files: ["src/runner/playwright/**"],
    rules: {
      "file-contract/file-contract": contract({
        imports: [
          { from: "@playwright/test", names: ["test"] },
          { from: "@playwright/test/reporter", typeOnly: true },
          { from: "node:path" },
          { from: "./*.ts" },
          ...domain,
          ...usecase,
        ],
        role: "runner/playwright",
      }),
    },
  },
];

/**
 * 入口の契約。export する名前は package の公開 API なので、名前まで固定する。
 * 値の再 export（`export { a } from`）は file-contract が必ず報告するので、
 * `export const a = aOf` の形で公開する。
 */
const entryOverrides = [
  {
    files: ["src/index.ts"],
    rules: {
      "file-contract/file-contract": contract({
        exports: [
          { kind: "constant", name: "defineSpec" },
          { kind: "constant", name: "formatSpecCase" },
          { kind: "constant", name: "defineScenario" },
          { kind: "constant", name: "formatScenarioStep" },
          { kind: "type", name: "Spec*" },
          { kind: "type", name: "Scenario*" },
        ],
        imports: [{ from: "./domain/spec/*.ts" }],
        role: "main の入口（index.ts）",
      }),
    },
  },
  {
    files: ["src/vitest.ts"],
    rules: {
      "file-contract/file-contract": contract({
        exports: [
          { kind: "constant", name: "specIt" },
          { kind: "constant", name: "specItEach" },
          { kind: "type", name: "SpecIt*" },
          { kind: "type", name: "SpecContractTaskMeta" },
        ],
        imports: [
          { from: "./runner/vitest/spec-it.ts" },
          { from: "./vitest-meta.ts", typeOnly: true },
        ],
        role: "vitest の入口（vitest.ts）",
      }),
    },
  },
  {
    files: ["src/reporter.ts"],
    rules: {
      "file-contract/file-contract": contract({
        exports: [
          { kind: "constant", name: "specCoverageReporter" },
          { kind: "type", name: "SpecCoverageReporterOptions" },
          { kind: "type", name: "SpecContractTaskMeta" },
        ],
        imports: [
          { from: "./runner/vitest/coverage-reporter.ts" },
          { from: "./vitest-meta.ts", typeOnly: true },
        ],
        role: "vitest reporter の入口（reporter.ts）",
      }),
    },
  },
  {
    files: ["src/storybook.ts"],
    rules: {
      "file-contract/file-contract": contract({
        exports: [
          { kind: "constant", name: "specPlay" },
          { kind: "type", name: "SpecPlay*" },
        ],
        imports: [{ from: "./runner/storybook/spec-play.ts" }],
        role: "Storybook の入口（storybook.ts）",
      }),
    },
  },
  {
    files: ["src/playwright.ts"],
    rules: {
      "file-contract/file-contract": contract({
        exports: [
          { kind: "constant", name: "scenarioTest" },
          { kind: "type", name: "Scenario*" },
        ],
        imports: [
          { from: "./runner/playwright/scenario-test.ts" },
          { from: "./runner/playwright/scenario-types.ts", typeOnly: true },
        ],
        role: "Playwright の入口（playwright.ts）",
      }),
    },
  },
  {
    files: ["src/playwright-reporter.ts"],
    rules: {
      "file-contract/file-contract": contract({
        defaultExport: true,
        exports: [{ kind: "type", name: "ScenarioCoverageReporterOptions" }],
        imports: [{ from: "./runner/playwright/coverage-reporter.ts" }],
        role: "Playwright reporter の入口（playwright-reporter.ts）",
      }),
    },
  },
  {
    files: ["src/lint.ts"],
    rules: {
      "file-contract/file-contract": contract({
        defaultExport: true,
        exports: [{ kind: "type", name: "SpecContractLintPlugin" }],
        imports: [
          { from: "node:module", names: ["createRequire"] },
          { from: "@oxlint/plugins", typeOnly: true },
          { from: "./lint/rules/*.ts" },
        ],
        role: "oxlint / ESLint プラグインの入口（lint.ts）",
      }),
    },
  },
  {
    files: ["src/cli.ts"],
    rules: {
      "file-contract/file-contract": contract({
        exports: [],
        imports: [
          { from: "./usecase/check/run-check.ts", names: ["runCheck"] },
          { from: "./usecase/sync/run-sync.ts", names: ["runSync"] },
        ],
        role: "CLI の入口（cli.ts）",
        sideEffects: ["process.exit"],
      }),
    },
  },
];

/**
 * ファイル種別ごとの契約。層の契約より後に書いて、同じファイルでは種別の契約を優先させる。
 */
const fileKindOverrides = [
  {
    files: ["src/domain/*/types.ts"],
    rules: {
      "file-contract/file-contract": contract({
        declarations: ["type"],
        exports: [{ kind: "type" }],
        imports: [
          { from: "./*.ts", typeOnly: true },
          { from: "../*/*.ts", typeOnly: true },
        ],
        role: "domain の types.ts",
      }),
    },
  },
  {
    files: tests,
    rules: {
      "file-contract/file-contract": contract({
        cognitiveComplexity: undefined,
        exports: [],
        imports: [
          { from: "vitest" },
          { from: "vitest/node", typeOnly: true },
          { from: "oxlint/plugins-dev", names: ["RuleTester"] },
          { from: "node:fs" },
          { from: "node:os", names: ["tmpdir"] },
          { from: "node:path" },
          { from: "./*.ts" },
          { from: "./*/*/*.ts" },
          { from: "../../*/*/*.ts" },
        ],
        maxLines: TEST_MAX_LINES,
        maxLinesPerFunction: undefined,
        role: "テストファイル",
        sideEffects: [
          "afterEach",
          "beforeEach",
          "describe",
          "it",
          "it.each",
          "specIt",
          "specIt.each",
        ],
      }),
    },
  },
];

export default defineConfig({
  categories: {
    correctness: "error",
    suspicious: "warn",
  },
  ignorePatterns: [
    "dist/**",
    "test/e2e/fixture/**",
    "test/e2e-playwright/fixture/**",
    "test/e2e-storybook/fixture/**",
  ],
  jsPlugins: ["eslint-plugin-file-contract"],
  overrides: [
    {
      files: ["src/runner/vitest/spec-it.ts"],
      rules: {
        "vitest/expect-expect": "off",
        "vitest/valid-title": "off",
      },
    },
    {
      files: tests,
      rules: {
        "vitest/no-standalone-expect": [
          "error",
          { additionalTestBlockFunctions: ["specIt", "specIt.each"] },
        ],
      },
    },
    {
      files: ["src/**"],
      rules: {
        complexity: ["error", COMPLEXITY],
        "file-contract/allowed-files": [
          "error",
          {
            allowed: [
              "index.ts",
              "vitest.ts",
              "vitest-meta.ts",
              "reporter.ts",
              "storybook.ts",
              "playwright.ts",
              "playwright-reporter.ts",
              "cli.ts",
              "lint.ts",
              "*.test.ts",
              "domain/*/*.ts",
              "infra/*/*.ts",
              "usecase/*/*.ts",
              "lint/rules/*.ts",
              "runner/vitest/*.ts",
              "runner/storybook/*.ts",
              "runner/playwright/*.ts",
            ],
            locale: "ja",
            scope: "src",
          },
        ],
      },
    },
    {
      files: [vitestMeta],
      rules: {
        "typescript/consistent-type-definitions": "off",
        "typescript/no-empty-interface": "off",
        "typescript/no-empty-object-type": "off",
      },
    },
    ...layerOverrides,
    ...entryOverrides,
    ...fileKindOverrides,
  ],
  plugins: ["typescript", "unicorn", "import", "oxc", "node", "vitest"],
  rules: {
    "typescript/consistent-type-definitions": ["error", "type"],
    "typescript/no-explicit-any": "error",
    "typescript/no-non-null-assertion": "error",
  },
});
