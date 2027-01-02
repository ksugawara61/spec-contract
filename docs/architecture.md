# Architecture

This document describes how `src/` is organized: the layers, what each directory is responsible for, and which way the dependencies point.
The rules here are enforced by [eslint-plugin-file-contract](https://github.com/ksugawara61/eslint-plugin-file-contract) in [`oxlint.config.ts`](../oxlint.config.ts), so `pnpm lint` fails when the code drifts from this document.

## Layers

`src/` is split into five layers. A layer may import only the layers below it.
The lint rules of `spec-contract/lint` sit beside them in `lint/`, which imports nothing but the types of `@oxlint/plugins`.

```mermaid
flowchart TD
  entry["Entries<br/>src/*.ts"]
  runner["runner<br/>vitest / Storybook / Playwright integration"]
  usecase["usecase<br/>commands and end-of-run work"]
  infra["infra<br/>file system and oxc-parser"]
  domain["domain<br/>types and pure logic"]
  lint["lint<br/>oxlint / ESLint rules"]

  entry --> runner
  entry --> usecase
  entry --> domain
  runner --> usecase
  runner --> domain
  usecase --> infra
  usecase --> domain
  infra --> domain
  entry --> lint
```

| Layer   | Responsibility                                                                                                   | May import                                                                                                                                 |
| ------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Entries | The `exports` and `bin` of `package.json`. Each one gives the public names to what a lower layer implements.     | One runner (`index.ts`: `domain/spec` only, `cli.ts`: `usecase` only)                                                                      |
| runner  | Ties specs and scenarios to a test runner: `specIt`, `specPlay`, `scenarioTest`, and the two coverage reporters. | `vitest` (`it` only), `vitest/node` (types only), `@playwright/test` (`test` only), `usecase`, `domain`; `runner/storybook`: `domain` only |
| usecase | The flows the CLI and the reporters run: `spec-contract`, `spec-contract sync`, and saving a coverage report.    | `node:path`, `infra`, `domain`                                                                                                             |
| infra   | Talks to the outside: the file system, the JSON report file, and `oxc-parser` to read source files.              | `node:fs`, `node:path`, `domain`; `oxc-parser` in `infra/source` only                                                                      |
| domain  | Types and pure logic: specs, scenarios, coverage reports, and the edits `sync` makes. No I/O, no outside module. | Other `domain` files only                                                                                                                  |
| lint    | The rules of `spec-contract/lint`, which read `specIt` calls in the AST that oxlint or ESLint gives them.        | Other `lint` files, `@oxlint/plugins` (types only)                                                                                         |

Every layer is fixed at the depth `src/<layer>/<area>/<file>.ts` by `allowed-files`.
Because the depth is fixed, a relative glob such as `../../domain/*/*.ts` is enough to say which layer a file may import.

Two properties follow from the layers and are worth keeping:

- **The main entry is bundler-safe.** `index.ts` imports only `domain/spec`, and `domain` imports nothing outside itself, so a `spec.ts` can be loaded by Storybook, a browser bundle or any test runner without pulling in vitest or Node.js modules.
- **The Storybook entry imports nothing from Storybook.** `runner/storybook` imports only `domain`, and the play context is a type parameter inferred from the story. A stories file can import it in any Storybook framework, and projects without Storybook never load it.
- **The vitest entries never load the parser.** Only `infra/source` imports `oxc-parser`, and only the Playwright reporter and `sync` reach it. Reading scenario files is kept in its own file, `usecase/coverage/declared-scenarios.ts`, so the vitest reporter does not import it.

## Directory structure

```text
src/
├── index.ts                  spec-contract                      defineSpec, defineScenario, formatSpecCase, formatScenarioStep
├── vitest.ts                 spec-contract/vitest               specIt, specItEach
├── reporter.ts               spec-contract/reporter             specCoverageReporter (vitest)
├── storybook.ts              spec-contract/storybook            specPlay
├── playwright.ts             spec-contract/playwright           scenarioTest
├── playwright-reporter.ts    spec-contract/playwright-reporter  default export: the Playwright reporter
├── cli.ts                    bin: spec-contract                 runs runCheck or runSync, then process.exit
├── lint.ts                   spec-contract/lint                 default export: the oxlint / ESLint plugin
├── vitest-meta.ts            types meta.specContractCaseId on vitest's TaskMeta (the one file without a contract)
├── runner/
│   ├── vitest/
│   │   ├── spec-it.ts            specIt / specIt.each and the types of their phases
│   │   └── coverage-reporter.ts  collects which cases passed (specIt tests and specPlay stories), then saves and prints the report
│   ├── storybook/
│   │   └── spec-play.ts          specPlay: a story's play function that runs the phases, then adds a spec-contract report
│   └── playwright/
│       ├── scenario-test.ts      scenarioTest: runs given and each step as a test.step
│       ├── scenario-types.ts     the phase and builder types, ScenarioGivenOf / ScenarioStepOf
│       └── coverage-reporter.ts  collects which scenarios passed, fails the run when one is missing
├── usecase/
│   ├── check/
│   │   └── run-check.ts          the spec-contract command: reads each report and decides the exit code
│   ├── sync/
│   │   ├── args.ts               the arguments of spec-contract sync
│   │   ├── run-sync.ts           spec-contract sync: one test file per spec file
│   │   └── sync-test-file.ts     parses the test file and returns its new content
│   └── coverage/
│       ├── coverage-files.ts     which spec or scenario files a reporter checks (full / related)
│       ├── declared-scenarios.ts reads the scenarios a scenario file declares (Playwright reporter only)
│       └── report-files.ts       where each reporter saves its JSON report
├── infra/
│   ├── fs/
│   │   └── files.ts              exists, read, write, list files by name
│   ├── report/
│   │   └── report-file.ts        the default report path, writing and reading the JSON report
│   └── source/
│       ├── ast.ts                reads literal values from a parsed spec or scenario file
│       ├── spec-source.ts        readDeclaredSpecs: the defineSpec calls of a spec file
│       ├── scenario-source.ts    readDeclaredScenarios: the defineScenario calls of a scenario file
│       ├── test-ast.ts           walks a parsed test file
│       └── test-source.ts        readTestSource: the tests sync manages, the describes and the vitest import
├── lint/
│   └── rules/
│       ├── ast.ts                walks ESTree nodes: descendants, calls, object literal properties
│       ├── phases.ts             phaseRuns: the run of given, when or yields in a specIt or specPlay call
│       ├── messages.ts           the messages in English and Japanese (settings["spec-contract"].locale)
│       ├── no-expect-in-given-when.ts
│       ├── no-waiting-in-when.ts
│       ├── no-event-in-yields.ts
│       ├── use-expression-when.ts
│       └── no-raw-vitest-test.ts
└── domain/
    ├── spec/
    │   ├── spec.ts               SpecCase, Spec, defineSpec, formatSpecCase
    │   ├── scenario.ts           ScenarioStep, Scenario, defineScenario, formatScenarioStep
    │   ├── phases.ts             the given / when / yields phase types specIt and specPlay share, runPhases
    │   └── meta.ts               how a test carries its spec id (meta key, Storybook report, annotation type)
    ├── report/
    │   ├── types.ts              SpecCoverageReport
    │   ├── build-report.ts       matches declared ids against covered ids
    │   ├── report-lines.ts       what a reporter prints at the end of a run
    │   └── violations.ts         what the spec-contract command prints for a failing report
    ├── source/
    │   └── types.ts              what the parsers return: declared cases and scenarios, managed tests
    └── sync/
        ├── sentence.ts           how sync words a case: the test title and the phase comments (en / ja)
        ├── plan.ts               which tests to add, rename and remove
        ├── render.ts             the text of a new it / describe
        ├── edits.ts              renaming and removing a test, applying edits
        ├── add-edits.ts          adding tests to an existing describe or a new one
        ├── sync-content.ts       the content of a test file after sync
        └── types.ts              SyncPlan, SyncStyle, Edit
```

Tests sit next to the file they test as `*.test.ts`.
The tests of the public API, such as `vitest.test.ts`, sit next to the entries and import them.

## Dependencies between areas

The graph below is one level finer than the layers: each box is an area, `src/<layer>/<area>/`.
An arrow means at least one file in the area imports the other.

```mermaid
flowchart TB
  subgraph entries [Entries]
    index["index.ts"]
    vitestEntry["vitest.ts"]
    reporterEntry["reporter.ts"]
    storybookEntry["storybook.ts"]
    playwrightEntry["playwright.ts"]
    playwrightReporterEntry["playwright-reporter.ts"]
    cli["cli.ts"]
    lintEntry["lint.ts"]
  end

  subgraph runner [runner]
    runnerVitest["runner/vitest"]
    runnerStorybook["runner/storybook"]
    runnerPlaywright["runner/playwright"]
  end

  subgraph usecase [usecase]
    check["usecase/check"]
    sync["usecase/sync"]
    coverage["usecase/coverage"]
  end

  subgraph infra [infra]
    fs["infra/fs"]
    reportFile["infra/report"]
    source["infra/source"]
  end

  subgraph lintLayer [lint]
    rules["lint/rules"]
  end

  subgraph domain [domain]
    spec["domain/spec"]
    report["domain/report"]
    sourceTypes["domain/source"]
    syncDomain["domain/sync"]
  end

  index --> spec
  vitestEntry --> runnerVitest
  reporterEntry --> runnerVitest
  storybookEntry --> runnerStorybook
  playwrightEntry --> runnerPlaywright
  playwrightReporterEntry --> runnerPlaywright
  cli --> check
  cli --> sync
  lintEntry --> rules

  runnerVitest --> coverage
  runnerVitest --> report
  runnerVitest --> spec
  runnerStorybook --> spec
  runnerPlaywright --> coverage
  runnerPlaywright --> report
  runnerPlaywright --> spec

  check --> fs
  check --> reportFile
  check --> report
  sync --> fs
  sync --> source
  sync --> syncDomain
  sync --> sourceTypes
  sync --> spec
  coverage --> fs
  coverage --> reportFile
  coverage --> source
  coverage --> report
  coverage --> spec

  reportFile --> fs
  reportFile --> report
  source --> sourceTypes
  source --> spec

  syncDomain --> sourceTypes
  syncDomain --> spec
  sourceTypes --> spec
```

`sync` in `usecase` reaches `source` in `infra` only through `spec-source.ts` and `test-source.ts`; `coverage` reaches it only through `declared-scenarios.ts`.

## How the pieces work together

### vitest: `specIt`, the reporter and the `spec-contract` command

A vitest reporter cannot fail a run, so the reporter only collects, and the command decides.

```mermaid
sequenceDiagram
  participant Test as test.ts (specIt)
  participant Reporter as runner/vitest/coverage-reporter
  participant Coverage as usecase/coverage
  participant Domain as domain/report
  participant Check as usecase/check (spec-contract)

  Test->>Test: names the test with formatSpecCase,<br/>stores the spec id in meta
  Test-->>Reporter: onTestCaseResult (spec id, passed)
  Reporter->>Coverage: coverageFilesOf (spec.ts files)
  Reporter->>Reporter: imports each spec.ts through vitest
  Reporter->>Domain: buildCoverageReport
  Reporter->>Coverage: saveSpecReport (coverage/spec-coverage.json)
  Check->>Check: reads the report of each project
  Check->>Domain: evaluateSpecReport
  Check-->>Check: exit 1 on an uncovered case or an unknown id
```

### Storybook: `specPlay` through `@storybook/addon-vitest`

A play function cannot reach vitest's test, so it cannot set `meta.specContractCaseId` as `specIt` does.
It adds a Storybook report instead, and `@storybook/addon-vitest` copies the story's reports to the test's `meta.reports` once the story has run.
From there on, the stories go through the same reporter and command as `specIt` tests.

```mermaid
sequenceDiagram
  participant Story as stories.tsx (specPlay)
  participant Addon as @storybook/addon-vitest
  participant Reporter as runner/vitest/coverage-reporter
  participant Check as usecase/check (spec-contract)

  Addon->>Story: renders the story, then runs play
  Story->>Story: given, when, every yields (runPhases)
  Story->>Addon: reporting.addReport({ type: "spec-contract", result: { caseId } })
  Addon-->>Reporter: onTestCaseResult (meta.reports, meta.storyId, passed)
  Reporter->>Reporter: reads the spec id from meta.reports;<br/>in related mode, counts the stories file's directory
  Reporter->>Reporter: builds and saves the report as for specIt
  Check-->>Check: exit 1 on an uncovered case or an unknown id
```

### Playwright: `scenarioTest` and its reporter

A Playwright reporter can fail the run, so it checks by itself.
It reads the scenario files with `oxc-parser` instead of running them.

```mermaid
sequenceDiagram
  participant Test as e2e.ts (scenarioTest)
  participant Reporter as runner/playwright/coverage-reporter
  participant Coverage as usecase/coverage
  participant Source as infra/source
  participant Domain as domain/report

  Test->>Test: one test, one test.step per phase,<br/>annotated with the scenario id
  Test-->>Reporter: onTestEnd (scenario id, passed)
  Reporter->>Coverage: coverageFilesOf (scenario.ts files)
  Reporter->>Coverage: declaredScenariosOf
  Coverage->>Source: readDeclaredScenarios
  Reporter->>Domain: buildCoverageReport
  Reporter->>Coverage: saveScenarioReport (coverage/scenario-coverage.json)
  Reporter-->>Reporter: status "failed" on an uncovered or unknown scenario
```

### `spec-contract sync`

```mermaid
sequenceDiagram
  participant Run as usecase/sync/run-sync
  participant Source as infra/source
  participant Domain as domain/sync
  participant Fs as infra/fs

  Run->>Source: readDeclaredSpecs (spec.ts)
  Run->>Source: readTestSource (test.ts, when it exists)
  Run->>Domain: planSync: tests to add, rename and remove
  Run->>Domain: edits, applied to the test file's text
  Run->>Fs: writes the test file (not with --check)
```

## Size limits

Every file also has size limits. Blank lines and comments are not counted, so documenting a function never pushes it over a limit.

| Limit                 | Source | Tests | Why                                                                                          |
| --------------------- | ------ | ----- | -------------------------------------------------------------------------------------------- |
| Lines per file        | 200    | 300   | One concern per file. Tests hold long fixture strings, so they get more.                     |
| Lines per function    | 40     | -     | A function fits on one screen. A `describe` callback is a list of tests, so tests have none. |
| Cognitive complexity  | 10     | -     | Nested branches are what make a function hard to read.                                       |
| Cyclomatic complexity | 10     | 10    | McCabe's original limit: the number of paths a test has to go through.                       |

## Changing the structure

- A new file goes in the layer whose imports it needs, at `src/<layer>/<area>/<file>.ts`. A file that needs a higher layer belongs to that layer.
- To add a file outside these paths, or to let a layer import something new, change `oxlint.config.ts` in the same PR, so the review covers the contract too, and update this document.
