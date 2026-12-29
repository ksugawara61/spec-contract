# Contributing

## Setup

```sh
pnpm install
```

## Checks

```sh
pnpm lint        # oxlint, with eslint-plugin-file-contract
pnpm fmt         # oxfmt (pnpm fmt:check to check only)
pnpm typecheck   # also checks the expectTypeOf assertions in the tests
pnpm test
pnpm test:e2e    # builds dist/ and runs it through vitest and the spec-contract command
```

### File contracts

`oxlint.config.ts` gives every file in `src/` a role with [eslint-plugin-file-contract](https://github.com/ksugawara61/eslint-plugin-file-contract), and lists what each role may import, export and declare.
`src/` is split into layers, and a layer only imports the layers below it.
`allowed-files` fixes each layer at `src/<layer>/<area>/<file>.ts`, so relative globs such as `../../domain/*/*.ts` are enough to state the direction.
See [docs/architecture.md](docs/architecture.md) for each directory's responsibility and diagrams of the dependencies.

| Layer               | Role                                                                                                                                                                                                  |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Entries             | `index.ts`, `vitest.ts`, `reporter.ts`, `playwright.ts`, `playwright-reporter.ts`, `lint.ts` and `cli.ts`: the `exports` and `bin` of `package.json`. Each exports the public names and nothing else. |
| `runner/vitest`     | `specIt` and the vitest reporter. Only `it` from vitest, and types only from `vitest/node`.                                                                                                           |
| `runner/playwright` | `scenarioTest` and the Playwright reporter. Only `test` from `@playwright/test`.                                                                                                                      |
| `usecase`           | The `check` and `sync` commands, and what the reporters do at the end of a run.                                                                                                                       |
| `infra`             | The file system, and `oxc-parser` in `infra/source` only, so neither the main entry nor the vitest entries load the parser.                                                                           |
| `lint/rules`        | The rules of `spec-contract/lint`. Types only from `@oxlint/plugins`, and no other layer.                                                                                                             |
| `domain`            | Types and pure logic: specs, scenarios, reports and the edits `sync` makes. It imports no module, so the main entry can be bundled without vitest or Node.js modules.                                 |

`vitest-meta.ts` types `meta.specContractCaseId` on vitest's `TaskMeta`. A module augmentation is not a statement `file-contract` can allow, so it is the one file with no contract.

Every file also has size limits, with blank lines and comments not counted:

| Limit                 | Source | Tests | Why                                                                                          |
| --------------------- | ------ | ----- | -------------------------------------------------------------------------------------------- |
| Lines per file        | 200    | 300   | One concern per file. Tests hold long fixture strings, so they get more.                     |
| Lines per function    | 40     | -     | A function fits on one screen. A `describe` callback is a list of tests, so tests have none. |
| Cognitive complexity  | 10     | -     | Nested branches are what make a function hard to read.                                       |
| Cyclomatic complexity | 10     | 10    | McCabe's original limit: the number of paths a test has to go through.                       |

To add a file or change what a file may do, change `oxlint.config.ts` in the same PR, so the review covers the contract too.

## Releasing

Add every user-facing change to the `## Unreleased` section of `CHANGELOG.md` in the PR that makes it.

1. On GitHub, run the `Release` workflow from `main` (Actions → Release → Run workflow) and choose `patch`, `minor` or `major`.
2. The workflow bumps `version` in `package.json`, moves the `## Unreleased` entries under the new version in `CHANGELOG.md`, runs the checks and verifies the packed tarball.
3. It pushes the release commit and the `v<version>` tag to `main`, stages the package on npm with provenance, and creates the GitHub release.
4. The staged version is not public yet. Check it, then approve it with 2FA in the **Staged Packages** tab of your npmjs.com account, or with the CLI:

   ```sh
   npm stage list spec-contract
   npm stage approve <stage-id>   # asks for 2FA
   ```

   Before approving, check that the version and the time match the run you started, and that the changes match the release notes.

### npm setup

The workflow publishes with [Trusted Publishing](https://docs.npmjs.com/trusted-publishers) and no token.
On npmjs.com, the package's Trusted Publisher points at this repository, `release.yml` and the `npm` environment, and allows only staged publishing.
A Trusted Publisher can only be added to a package that exists, so the first version (`0.0.0`) is published by hand.
