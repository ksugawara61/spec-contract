import { RuleTester } from "oxlint/plugins-dev";
import { describe, it } from "vitest";
import plugin from "./lint.ts";

/** RuleTester that reports through vitest and parses TSX. Each case's name becomes a test name. */
const createRuleTester = () => {
  RuleTester.describe = describe;
  RuleTester.it = it;
  return new RuleTester({
    languageOptions: { parserOptions: { lang: "tsx" } },
  });
};

const ruleTester = createRuleTester();

const { rules } = plugin;

/** A story whose play is a case of a spec, as a stories file writes it */
const story = (phases: string) =>
  `export const SubmitOk = { play: specPlay(spec, "key", { ${phases} }) };`;

describe("specPlay の phases にも specIt と同じルールを効かせる", () => {
  ruleTester.run("no-expect-in-given-when", rules["no-expect-in-given-when"], {
    invalid: [
      {
        code: story(
          "given: { desc: 'a', run: async ({ canvas }) => { await expect(canvas.getByRole('textbox')).toBeVisible(); } }",
        ),
        errors: 1,
        name: "given の expect は報告する",
      },
    ],
    valid: [
      {
        code: story(
          "yields: { desc: 'a', run: async (_, __, { args }) => { await expect(args.onSubmit).toHaveBeenCalled(); } }",
        ),
        name: "yields の expect は許可する",
      },
    ],
  });

  ruleTester.run("no-waiting-in-when", rules["no-waiting-in-when"], {
    invalid: [
      {
        code: story(
          "when: { desc: 'a', run: (_, { canvas }) => canvas.findByRole('button') }",
        ),
        errors: 1,
        name: "when の canvas.findBy* は報告する",
      },
    ],
    valid: [
      {
        code: story(
          "yields: { desc: 'a', run: async (_, __, { canvas }) => { await canvas.findByText('ok'); } }",
        ),
        name: "yields の findBy* は許可する",
      },
    ],
  });

  ruleTester.run("no-event-in-yields", rules["no-event-in-yields"], {
    invalid: [
      {
        code: story(
          "yields: { desc: 'a', run: async (_, __, { userEvent, canvas }) => { await userEvent.click(canvas.getByRole('button')); } }",
        ),
        errors: 1,
        name: "yields の userEvent は報告する",
      },
    ],
    valid: [
      {
        code: story(
          "when: { desc: 'a', run: (_, { userEvent, canvas }) => userEvent.click(canvas.getByRole('button')) }",
        ),
        name: "when の userEvent は許可する",
      },
    ],
  });

  ruleTester.run("use-expression-when", rules["use-expression-when"], {
    invalid: [
      {
        code: story(
          "when: { desc: 'a', run: async (_, { userEvent }) => { await userEvent.tab(); } }",
        ),
        errors: 1,
        name: "when のブロック本体は報告する",
      },
    ],
    valid: [
      {
        code: story(
          "when: { desc: 'a', run: (_, { userEvent }) => userEvent.tab() }",
        ),
        name: "when の式本体は許可する",
      },
    ],
  });
});
