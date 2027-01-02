# Changelog

## Unreleased

## 0.0.7

- `spec-contract/storybook`: `specPlay(spec, key, { given, when, yields })` returns the play function of a Storybook story that implements one case, with the same phases and type rules as `specIt`. Every `run` receives the story's play context, typed from the story's `play` property. Once the phases pass, it adds a `"spec-contract"` report, which `@storybook/addon-vitest` copies to the test's `meta.reports`. It imports nothing from Storybook, and `storybook` is an optional peer dependency.
- `specCoverageReporter`: a story covers the case in its `"spec-contract"` report, so stories and `specIt` tests are counted together. In `mode: "related"`, a stories file with a story that covers a case makes the spec file next to it checked.
- `spec-contract/lint`: `no-expect-in-given-when`, `no-waiting-in-when`, `no-event-in-yields` and `use-expression-when` also check the phases of `specPlay`.

## 0.0.6

- `spec-contract/lint`: a plugin for oxlint (`jsPlugins`) and ESLint with five rules for `specIt` tests. `no-expect-in-given-when` reports `expect` in `given` and `when`, `no-waiting-in-when` reports `waitFor` and `findBy*` in `when`, `no-event-in-yields` reports `fireEvent` and `userEvent` in `yields`, `use-expression-when` asks for a `when` with one expression, and `no-raw-vitest-test` reports plain `it` / `test`. `settings["spec-contract"].locale: "ja"` reports in Japanese.

## 0.0.5

- `spec-contract/playwright`: `ScenarioGivenOf<typeof scenario, Given>` and `ScenarioStepOf<typeof scenario, When, Previous, Result>` type a scenario's `given` and one of its steps written in their own files, with `as const satisfies`. The step is chosen by its `when` sentence, the sentences are checked where the phase is written, and every `run` gets its parameters typed. `when` may return `Result` or a promise of it.

## 0.0.4

- `spec-contract/playwright-reporter`: `mode: "related"` now finds the test files that ran. It read the test's location, which Playwright sets to this package, where `scenarioTest` calls `test`, so it checked no scenario. It now reads the title of the test's file suite.

## 0.0.3

- `defineScenario` declares an end-to-end scenario: a `description`, where it starts (`given`) and a chain of `when` / `yields` steps, with every sentence kept as a literal type. `formatScenarioStep` formats one step.
- `spec-contract/playwright`: `scenarioTest(scenario).given(…).step(…)` registers a scenario as one Playwright test named with its description. Each phase must repeat the scenario's sentence, the steps come in the declared order, and each step receives what the previous one returned. Every phase runs as a `test.step` named `Given …`, `When …`, `Then …`.
- `spec-contract/playwright-reporter`: a Playwright reporter that matches the scenarios declared in `scenario.ts` files against the tests that ran, writes `coverage/scenario-coverage.json`, and fails the run when a scenario has no passing test.

## 0.0.2

- `spec-contract sync <spec-file>` writes a plain vitest test file from a spec file: one `describe` per feature, and one `it` per case whose title reads as one sentence (`given …, when …, then …`), whose `meta.specContractCaseId` is the case's id, and whose body is `// Given …` comments to fill in. On an existing file it adds tests for new cases, renames tests whose case changed and removes tests whose case is gone. `--check` only reports, and exits with 1 when the file is out of step. `--locale ja` words the titles and comments in Japanese. The tests it writes need Vitest 4.1 or later.
- `specIt`: a destructured `run` parameter in an array of `yields` phases, such as `run: ({ created }) => …`, now typechecks.
- `meta.specContractCaseId` is typed on vitest's `TaskMeta` once `spec-contract/vitest` or `spec-contract/reporter` is loaded by the TypeScript program.

## 0.0.1

First release.
The API was extracted from the [curio](https://github.com/ksugawara61/curio) monorepo, where it ran as `@curio/spec`.

- `defineSpec` and `formatSpecCase`: declare a feature's test cases in Given / When / Then, with every sentence kept as a literal type.
- `spec-contract/vitest`: `specIt` and `specIt.each` register a case as a vitest test whose phases must repeat the spec's sentences.
- `spec-contract/reporter`: `specCoverageReporter` matches the declared cases against the tests that ran and writes `coverage/spec-coverage.json`.
- The `spec-contract` command fails when a case has no passing test or a test names an undeclared case.

Changes from `@curio/spec`:

- The reporter is a function, `specCoverageReporter(options)`, instead of the `SpecCoverageReporter` class.
- `featuresDir` is now `specDir`, and every option is optional: `specDir` defaults to `src` and `outputFile` to `coverage/spec-coverage.json`, both under vitest's root.
- `specFileName` and `testFileNames` change the `spec.ts` and `test.ts(x)` file names.
- `scripts/check-spec-coverage.mjs` is now the `spec-contract` command.
