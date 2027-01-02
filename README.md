# spec-contract

Declare a feature's test cases as a typed spec, in Given / When / Then.
Write each test against one case, and fail CI when a case has no passing test.

A spec agreed on in an issue or a review stays in the code as a `spec.ts`, not as a checklist in a comment.
The test repeats the spec's sentences, and TypeScript checks that the two match.

```ts
// src/features/todo-add/spec.ts
import { defineSpec } from "spec-contract";

export const spec = defineSpec("todo-add", {
  "render.form": {
    when: "open the add screen",
    yields: "a form to enter the title is shown",
  },
  "submit.ok": {
    given: "a title is entered",
    when: "submit the form",
    yields: "the todo is created and the screen goes back",
  },
});
```

```tsx
// src/features/todo-add/test.tsx
import { specIt } from "spec-contract/vitest";
import { spec } from "./spec";

specIt(spec, "submit.ok", {
  given: {
    desc: "a title is entered",
    run: async () => {
      const { back } = await mockUseRouter();
      render(<TodoAdd />);
      fillTitle("Buy milk");
      return { back };
    },
  },
  when: {
    desc: "submit the form",
    run: () => fireEvent.click(screen.getByRole("button", { name: "Add" })),
  },
  yields: {
    desc: "the todo is created and the screen goes back",
    run: async (_when, { back }) => {
      expect(await screen.findByText("Todo added")).toBeInTheDocument();
      expect(back).toHaveBeenCalled();
    },
  },
});
```

```text
$ vitest run && spec-contract

📋 Spec Coverage: .
==================================================
Mode:       full
Spec files: 1
Satisfied:  1

❌ Uncovered spec cases (write a test with specIt for each):
  todo-add:
    - todo-add.render.form: When open the add screen / Then a form to enter the title is shown
```

## Install

```sh
npm install --save-dev spec-contract
```

Node.js 20.19 or later is required.
`spec-contract/vitest` and `spec-contract/reporter` need [Vitest](https://vitest.dev/) 3.2 or later.
`spec-contract/storybook` works with [Storybook](https://storybook.js.org/) 9 or later and [`@storybook/addon-vitest`](https://storybook.js.org/docs/writing-tests/integrations/vitest-addon), and is tested with Storybook 11.1.
`spec-contract/playwright` and `spec-contract/playwright-reporter` need [Playwright](https://playwright.dev/) 1.50 or later.
`spec-contract/lint` runs as an [oxlint JS plugin](https://oxc.rs/docs/guide/usage/linter/js-plugins.html) or an ESLint 9+ plugin.

## Entry points

| Import                              | What it has                                                                            | Depends on                |
| ----------------------------------- | -------------------------------------------------------------------------------------- | ------------------------- |
| `spec-contract`                     | `defineSpec`, `formatSpecCase`, `defineScenario`, `formatScenarioStep` and their types | nothing                   |
| `spec-contract/vitest`              | `specIt`, `specIt.each`                                                                | vitest                    |
| `spec-contract/reporter`            | `specCoverageReporter`                                                                 | Node.js, vitest           |
| `spec-contract/storybook`           | `specPlay`                                                                             | nothing                   |
| `spec-contract/playwright`          | `scenarioTest`, `ScenarioGivenOf`, `ScenarioStepOf`                                    | @playwright/test          |
| `spec-contract/playwright-reporter` | The scenario coverage reporter (default export)                                        | Node.js, @playwright/test |
| `spec-contract/lint`                | oxlint / ESLint rules for how `specIt` tests and `specPlay` stories are written        | nothing                   |
| `spec-contract` command             | Fails when a case is uncovered or unknown                                              | Node.js                   |

The main entry imports nothing, so a `spec.ts` can be loaded by Storybook or any bundler without pulling in vitest.

## `defineSpec`

`defineSpec(featureId, cases)` declares the cases of one feature.
Each key of `cases` names a case, and the case has these fields:

| Field    | Description                                                          |
| -------- | -------------------------------------------------------------------- |
| `given`  | The precondition. Omit it for a case without one.                    |
| `when`   | **Required.** The action. One per case.                              |
| `yields` | **Required.** The observable outcome. An array for several outcomes. |

`yields` is Gherkin's Then.
It is named so that keys sorted alphabetically (`given` < `when` < `yields`), such as by a `sort-keys` lint rule, still read in Gherkin order.

`spec.caseId(key)` returns the case's id, `"<featureId>.<key>"`.
It accepts only declared keys.

`formatSpecCase(case)` formats a case as one line.
Test names and reports use it, so they always match the spec:

```ts
formatSpecCase({
  given: "a title is entered",
  when: "submit the form",
  yields: ["the todo is created", "the screen goes back"],
});
// "Given a title is entered / When submit the form / Then the todo is created / And the screen goes back"
```

## `specIt`

`specIt(spec, key, phases)` registers one case as a vitest test.
Each phase is `{ desc, run }`: `desc` repeats the spec's sentence, and `run` implements it.

- `desc` must equal the spec's sentence. Change one side only, and the typecheck fails.
- The test is named with `formatSpecCase`. There is no name argument, so the spec is the only source.
- `given` is required when the case declares `given`, and not allowed otherwise.
- `when` receives the value `given` returned. `yields` receives the value `when` returned and the value `given` returned.
- Every `run` receives vitest's test context last, for `onTestFinished` and the like.
- When the case's `yields` is an array, write `yields` as an array of phases in the same order. They run one after another.

`specIt.each(spec, key)(rows, phases)` runs one case over several rows, one test per row.
Each row needs a `name`, which is appended to the test's name, and every `run` receives the row first:

```ts
specIt.each(spec, "validation.title")(
  [
    { name: "empty", title: "" },
    { name: "spaces only", title: "   " },
  ],
  {
    given: { desc: "the title is blank", run: (row) => fillTitle(row.title) },
    when: { desc: "submit the form", run: () => submit() },
    yields: {
      desc: "an error is shown",
      run: async () => expect(await screen.findByRole("alert")).toBeVisible(),
    },
  },
);
```

`specIt` stores the case's id in the test's `meta`, which the reporter reads.
It does not use `annotate()`, so reporters such as GitHub Actions do not print a notice for every test.

## `specPlay`

`specPlay(spec, key, phases)` returns the play function of a Storybook story that implements one case.
The phases are written as in `specIt`, and follow the same rules: `desc` must equal the spec's sentence, `given` is required exactly when the case declares it, and an array of `yields` follows the spec's array.

```tsx
// stories.tsx
import type { Meta, StoryObj } from "@storybook/react-vite";
import { specPlay } from "spec-contract/storybook";
import { expect, fn } from "storybook/test";
import { TodoForm } from "./form.tsx";
import { spec } from "./spec.ts";

const meta = {
  args: { onSubmit: fn() },
  component: TodoForm,
} satisfies Meta<typeof TodoForm>;

export default meta;

type Story = StoryObj<typeof meta>;

export const SubmitOk: Story = {
  play: specPlay(spec, "submit.ok", {
    given: {
      desc: "a title is entered",
      run: async ({ canvas, userEvent }) => {
        await userEvent.type(canvas.getByLabelText("Title"), "milk");
        return { title: "milk" };
      },
    },
    when: {
      desc: "submit the form",
      run: (_, { canvas, userEvent }) =>
        userEvent.click(canvas.getByRole("button", { name: "Add" })),
    },
    yields: {
      desc: "the todo is created and the screen goes back",
      run: async (_, { title }, { args }) => {
        await expect(args.onSubmit).toHaveBeenCalledWith(title);
      },
    },
  }),
};
```

- Every `run` receives the story's play context last. Its type comes from the story's `play` property, so `canvas`, `userEvent` and `args` are typed as the story types them. Give the story a type, such as `Story` above or `satisfies Story`, for that.
- The story renders before `play` runs, as any story does, so `given` starts from the rendered story. Set up what must exist before the render with `args`, `loaders` or `beforeEach`.
- `specPlay` has no `.each`: one story is one case. Write one story per case.

When the stories run through `@storybook/addon-vitest`, `specCoverageReporter` counts them with the `specIt` tests.
Once every phase has passed, the play function adds a report of type `"spec-contract"` with `context.reporting.addReport`, and the addon copies the story's reports to the test's `meta.reports`, where the reporter reads the case's id.
A story whose play fails adds no report, so its case stays uncovered.
The reporter only needs to be in the vitest config that runs the Storybook project; with `test.projects`, one reporter counts the stories and the `specIt` tests together.

`spec-contract/storybook` imports nothing from Storybook, so projects without Storybook are not affected, and `storybook` is an optional peer dependency.

## `specCoverageReporter`

Add the reporter to the vitest config:

```ts
// vitest.config.ts
import { specCoverageReporter } from "spec-contract/reporter";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    reporters: ["default", specCoverageReporter({ specDir: "src/features" })],
  },
});
```

| Option          | Description                                                                                                                                                                                                                                      |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `mode`          | `"full"` (default) checks every spec file under `specDir`. `"related"` checks only the spec files next to the test files that ran, for partial runs. A stories file counts as a test file once one of its stories covers a case with `specPlay`. |
| `specDir`       | Where to look for spec files. Defaults to `src`, under vitest's root.                                                                                                                                                                            |
| `outputFile`    | Where to write the report. Defaults to `coverage/spec-coverage.json`, under vitest's root.                                                                                                                                                       |
| `specFileName`  | The file name of a spec. Defaults to `"spec.ts"`.                                                                                                                                                                                                |
| `testFileNames` | The file names of the tests next to a spec, used by `"related"`. Defaults to `["test.ts", "test.tsx"]`.                                                                                                                                          |

The reporter loads every spec file, and sorts the declared cases into:

- **satisfied**: a passing test covers the case.
- **uncovered**: no passing test covers the case.
- **unknown**: a test names an id that no spec declares.

It prints the result and writes it as JSON, but never fails the run: a vitest reporter cannot.
The `spec-contract` command does that.

## The `spec-contract` command

```sh
spec-contract [project-path ...]
```

Reads `<project-path>/coverage/spec-coverage.json` and exits with 1 when any case is uncovered or unknown.
The project path defaults to the current directory.
Run it after vitest:

```json
{
  "scripts": {
    "test": "vitest run && spec-contract"
  }
}
```

## `spec-contract sync`

Prefer plain `it` to `specIt`? `spec-contract sync` writes the test file from the spec file, and keeps it in step as the spec changes.
A person or a coding agent then fills in each test.

```sh
spec-contract sync src/features/todo-add/spec.ts
```

```ts
// src/features/todo-add/test.ts
import { describe, it } from "vitest";

describe("TodoAdd", () => {
  it(
    "when open the add screen, then a form to enter the title is shown",
    { meta: { specContractCaseId: "todo-add.render.form" } },
    () => {
      // When open the add screen
      // Then a form to enter the title is shown
    },
  );
});
```

The title reads as one sentence: `given …, when …, then … and …`.
`--locale ja` words the titles and comments in Japanese:

```ts
it(
  "タイトルを入力済みの状態で、フォームを送信すると、やることが作成される、前の画面に戻る",
  { meta: { specContractCaseId: "todo-add.submit.ok" } },
  () => {
    // 前提: タイトルを入力済み
    // 操作: フォームを送信する
    // 結果: やることが作成される
    // 結果: 前の画面に戻る
  },
);
```

In Japanese, `given` is followed by `の状態で` and `when` by `と`, so write `given` as a state (`タイトルを入力済み`) and `when` in the dictionary form of a verb (`フォームを送信する`).
Use the same `--locale` with `--check`: a title in the other language counts as out of step.

- The test file is `test.ts` next to the spec file, or `test.tsx` when it exists. `--test <file-name>` names another.
- Each feature gets a `describe` named after its id in PascalCase, such as `TodoAdd` for `todo-add`. `--describe <name>` names it, such as the component's name.
- A test is matched to its case by `meta.specContractCaseId`, which the reporter reads too. Tests without it are left alone.

On a test file that exists, `sync` changes only what the spec changed:

| The spec                     | The test file                                                                                           |
| ---------------------------- | ------------------------------------------------------------------------------------------------------- |
| declares a case with no test | gets a skeleton at the end of the feature's `describe`                                                  |
| changes a case's sentences   | gets the new title. A body that still holds only comments gets the new comments; other bodies are kept. |
| no longer declares a case    | loses the test                                                                                          |

`spec-contract sync --check` writes nothing, and exits with 1 when a test file is out of step. Run it in CI next to the coverage check.

The spec file is read without running it, so its `defineSpec` calls must use literals: a string feature id, and string sentences.

The tests `sync` writes pass `meta` to `it`, which needs Vitest 4.1 or later.
To typecheck `meta.specContractCaseId`, load `spec-contract/vitest` or `spec-contract/reporter` in the TypeScript program, such as from a `.d.ts` file:

```ts
// src/spec-contract.d.ts
import type {} from "spec-contract/vitest";
```

A `vitest.config.ts` that imports `spec-contract/reporter` does the same when the tsconfig includes it.

## Lint rules

`spec-contract/lint` is a plugin for oxlint and ESLint that keeps each phase of `specIt` and `specPlay` to its job: `given` sets up, `when` performs one action, and `yields` asserts.
The rules look at `specIt(spec, key, { given, when, yields })` and `specPlay(spec, key, { given, when, yields })` calls with an object literal as the third argument.
`no-raw-vitest-test` is for spec test files only: do not turn it on for stories files.

| Rule                                    | Reports                                                                                                                                                                   |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `spec-contract/no-expect-in-given-when` | `expect(...)` in the `run` of `given` or `when`, the first one of each phase. `expect.soft` is not reported.                                                              |
| `spec-contract/no-waiting-in-when`      | `waitFor(...)` and `findBy*` queries in the `run` of `when`. Assertions that wait belong in `yields`.                                                                     |
| `spec-contract/no-event-in-yields`      | `fireEvent`, `userEvent.*` and `user.*` calls in the `run` of `yields`.                                                                                                   |
| `spec-contract/use-expression-when`     | A `when` whose `run` has a block body. Write one action as an expression, such as `run: async () => user.click(button)`.                                                  |
| `spec-contract/no-raw-vitest-test`      | Every identifier named `it` or `test`, including imports, so that every test in a spec test file goes through `specIt`. Keep unit tests of pure functions in other files. |

The waiting and interaction rules know the names used by [Testing Library](https://testing-library.com/), which Storybook's `canvas` and `userEvent` share.
The examples below turn them on for spec test files, `test.ts` and `test.tsx` next to each spec.
For stories, add an override for `**/stories.tsx` with every rule but `no-raw-vitest-test`.

With oxlint:

```jsonc
// .oxlintrc.json
{
  "jsPlugins": ["spec-contract/lint"],
  "overrides": [
    {
      "files": ["**/test.ts", "**/test.tsx"],
      "rules": {
        "spec-contract/no-event-in-yields": "error",
        "spec-contract/no-expect-in-given-when": "error",
        "spec-contract/no-raw-vitest-test": "error",
        "spec-contract/no-waiting-in-when": "error",
        "spec-contract/use-expression-when": "error",
      },
    },
  ],
}
```

With ESLint:

```js
// eslint.config.js
import specContract from "spec-contract/lint";

export default [
  {
    files: ["**/test.ts", "**/test.tsx"],
    plugins: { "spec-contract": specContract },
    rules: {
      "spec-contract/no-event-in-yields": "error",
      "spec-contract/no-expect-in-given-when": "error",
      "spec-contract/no-raw-vitest-test": "error",
      "spec-contract/no-waiting-in-when": "error",
      "spec-contract/use-expression-when": "error",
    },
  },
];
```

The messages are in English. Set `settings["spec-contract"].locale` to `"ja"` for Japanese:

```jsonc
{ "settings": { "spec-contract": { "locale": "ja" } } }
```

## End-to-end scenarios

A spec case is one action and its outcome.
An end-to-end test follows a user through several pages, so it is a chain of them: a scenario.
`defineScenario` declares one, and `scenarioTest` from `spec-contract/playwright` runs it as a Playwright test.

```ts
// src/e2e/read-post/scenario.ts
import { defineScenario } from "spec-contract";

export const scenario = defineScenario("read-post", {
  description: "open a post from the list",
  given: "the post list is open",
  steps: [
    { when: "open the first post", yields: "the post's title is shown" },
    {
      when: "go back to the list",
      yields: ["the list is shown", "the post is marked as read"],
    },
  ],
});
```

```ts
// src/e2e/read-post/e2e.ts
import { scenarioTest } from "spec-contract/playwright";
import { scenario } from "./scenario";

scenarioTest(scenario)
  .given({
    desc: "the post list is open",
    run: async ({ page }) => {
      await page.goto("/posts");
      return postList(page);
    },
  })
  .step({
    when: { desc: "open the first post", run: (list) => list.openFirst() },
    yields: {
      desc: "the post's title is shown",
      run: (post) => post.expectTitle(),
    },
  })
  .step({
    when: { desc: "go back to the list", run: (post) => post.back() },
    yields: [
      { desc: "the list is shown", run: (list) => list.expectVisible() },
      { desc: "the post is marked as read", run: (list) => list.expectRead() },
    ],
  });
```

| Field         | Description                                                                        |
| ------------- | ---------------------------------------------------------------------------------- |
| `description` | **Required.** What the scenario is about. It names the test, so the logs show it.  |
| `given`       | **Required.** Where the scenario starts.                                           |
| `steps`       | **Required.** At least one `{ when, yields }`, in order. `yields` may be an array. |

`scenarioTest(scenario)` takes the phases one call at a time:

- `.given({ desc, run })` first, then one `.step({ when, yields })` per declared step, in the declared order.
  Each step is a call because a value that flows from one step to the next cannot be inferred inside one array literal.
- `desc` must equal the scenario's sentence, and a step out of order fails the typecheck. After the last step, `.step` is gone.
- `when` receives what the previous phase returned, and `yields` receives what `when` returned.
  Every `run` receives `{ context, page, request, testInfo }` last.
- The test is named with the description. Each phase runs as a `test.step` named `Given …`, `When …`, `Then …` or `And …`, so HTML reports and traces read like the scenario.
- The test fails at its start when `given` or a step is missing.
- Playwright takes a test's location from where `test` is called, which is inside this package. Reports show `dist/playwright.js` as the location, so filter by the description (`--grep`) or the file name rather than by `file:line`.

### Phases in their own files

When a scenario grows long, write `given` and each step in a file of their own, and keep `e2e.ts` a list of them.
`ScenarioGivenOf` and `ScenarioStepOf` type a phase written apart from `scenarioTest`, so `as const satisfies` checks its sentences where it is written and types the parameters of every `run`.

```
src/e2e/read-post/
├── scenario.ts
├── e2e.ts
├── given.ts
└── steps/
    ├── open-first-post.ts
    └── go-back-to-list.ts
```

```ts
// src/e2e/read-post/given.ts
import type { ScenarioGivenOf } from "spec-contract/playwright";
import type { scenario } from "./scenario";

export const given = {
  desc: "the post list is open",
  run: async ({ page }) => {
    await page.goto("/posts");
    return postList(page);
  },
} as const satisfies ScenarioGivenOf<typeof scenario, PostList>;
```

```ts
// src/e2e/read-post/steps/open-first-post.ts
import type { ScenarioStepOf } from "spec-contract/playwright";
import type { scenario } from "../scenario";

export const openFirstPost = {
  when: { desc: "open the first post", run: (list) => list.openFirst() },
  yields: {
    desc: "the post's title is shown",
    run: (post) => post.expectTitle(),
  },
} as const satisfies ScenarioStepOf<
  typeof scenario,
  "open the first post",
  PostList,
  Post
>;
```

```ts
// src/e2e/read-post/e2e.ts
scenarioTest(scenario).given(given).step(openFirstPost).step(goBackToList);
```

- `ScenarioGivenOf<typeof scenario, Given>`: `Given` is what `run` resolves to.
- `ScenarioStepOf<typeof scenario, When, Previous, Result>`: the step whose `when` is `When`. `Previous` is what the previous phase resolved to, and `Result` is what `when` resolves to.
  A step is chosen by its sentence rather than its position, so adding a step does not shift the others. Steps with the same `when` share the type.
- The order of the steps, and the values that flow between them, are still checked where they are passed to `scenarioTest`.

### The scenario coverage reporter

```ts
// playwright.config.ts
export default defineConfig({
  reporter: [["list"], ["spec-contract/playwright-reporter", { mode: "full" }]],
});
```

It reads every `scenario.ts` without running it, matches the scenarios against the tests that ran, writes `coverage/scenario-coverage.json`, and fails the run when a scenario has no passing test or a test names an undeclared scenario.
A Playwright reporter can fail the run, so no separate command is needed.

| Option             | Description                                                                                                                                    |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `mode`             | `"full"` (default) checks every scenario file under `scenarioDir`. `"related"` checks only the scenario files next to the test files that ran. |
| `scenarioDir`      | Where to look for scenario files. Defaults to `src`, next to the Playwright config.                                                            |
| `outputFile`       | Where to write the report. Defaults to `coverage/scenario-coverage.json`, next to the Playwright config.                                       |
| `scenarioFileName` | The file name of a scenario. Defaults to `"scenario.ts"`.                                                                                      |
| `testFileNames`    | The file names of the tests next to a scenario, used by `"related"`. Defaults to `["e2e.ts"]`.                                                 |

`defineScenario` calls must use literals only, like `spec-contract sync` expects of `defineSpec`.

## License

MIT
