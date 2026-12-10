# Changelog

## Unreleased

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
