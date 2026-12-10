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

`.oxlintrc.json` gives every file in `src/` a role with [eslint-plugin-file-contract](https://github.com/ksugawara61/eslint-plugin-file-contract), and lists what each role may import, export and declare.
`allowed-files` lists the files that may exist in `src/`.
Only `spec-source.ts` and `test-source.ts` may import `oxc-parser`, so neither the main entry nor the vitest entries load the parser.

| File             | Role                                                                                                                                                                  |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `index.ts`       | The main entry. It imports nothing, so a spec file can be bundled without vitest or Node.js modules.                                                                  |
| `meta.ts`        | How `specIt` and the tests `sync` writes pass a test's spec id to the reporter, through the test's `meta`.                                                            |
| `vitest-meta.ts` | Types `meta.specContractCaseId` on vitest's `TaskMeta`. A module augmentation is not a statement `file-contract` can allow, so this is the one file with no contract. |
| `vitest.ts`      | `spec-contract/vitest`. Only `it` from vitest, and only `formatSpecCase` from the main entry.                                                                         |
| `report.ts`      | The report's schema and its file I/O.                                                                                                                                 |
| `reporter.ts`    | `spec-contract/reporter`. Types only from `vitest/node`, so the reporter does not load vitest itself.                                                                 |
| `spec-source.ts` | Reads the cases a spec file declares, with `oxc-parser`, without running the file.                                                                                    |
| `test-source.ts` | Finds the tests `sync` manages in a test file, with `oxc-parser`.                                                                                                     |
| `sentence.ts`    | How `sync` words a case: the test title and the phase comments, per locale.                                                                                           |
| `sync.ts`        | `spec-contract sync`: plans and applies the edits to a test file.                                                                                                     |
| `check.ts`       | Decides the command's exit code. It returns the code instead of exiting, so it can be tested.                                                                         |
| `cli.ts`         | The `spec-contract` command: it calls `runCheck` or `runSync` and `process.exit`, and nothing else.                                                                   |
| `*.test.ts`      | Tests. No `let` at the top level: keep the state of a suite inside its `describe`.                                                                                    |

To add a file or change what a file may do, change `.oxlintrc.json` in the same PR, so the review covers the contract too.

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
