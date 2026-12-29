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

const specIt = (phases: string) => `specIt(spec, "key", { ${phases} });`;

describe("no-expect-in-given-when", () => {
  ruleTester.run("no-expect-in-given-when", rules["no-expect-in-given-when"], {
    invalid: [
      {
        code: specIt(
          "given: { desc: 'a', run: () => { expect(1).toBe(1); } }, when: { desc: 'b', run: () => x() }",
        ),
        errors: 1,
        name: "given の expect は報告する",
      },
      {
        code: specIt("when: { desc: 'b', run: () => expect(x) }"),
        errors: [
          {
            message:
              "Do not call expect in when. when only performs the action; move the assertion to yields.",
          },
        ],
        name: "when の expect は報告する",
      },
      {
        code: specIt(
          "given: { run: () => { expect(1); expect(2); } }, when: { run: () => expect(3) }",
        ),
        errors: 2,
        name: "フェーズごとに最初の expect を 1 件だけ報告する",
      },
      {
        code: specIt("given: { run: () => { const f = () => expect(1); } }"),
        errors: 1,
        name: "ネストした関数の中の expect も報告する",
      },
      {
        code: specIt("...rest, given: { run: () => { expect(1); } }"),
        errors: 1,
        name: "spread があっても given を探す",
      },
      {
        code: specIt("given: { run: () => { expect(1); } }"),
        errors: [
          {
            message:
              "given 内で expect を呼ぶことは禁止されています。given は前提の構築だけを行い、検証は yields に移してください。",
          },
        ],
        name: 'settings["spec-contract"].locale が ja なら日本語で報告する',
        settings: { "spec-contract": { locale: "ja" } },
      },
    ],
    valid: [
      {
        code: specIt("yields: { run: () => { expect(1); } }"),
        name: "yields の expect は許可する",
      },
      {
        code: specIt("given: { run: () => { expect.soft(1); } }"),
        name: "expect.soft は対象外",
      },
      {
        code: "specIt.each(spec, 'a', { given: { run: () => { expect(1); } } });",
        name: "specIt.each は対象外",
      },
      {
        code: "specIt(spec, { given: { run: () => { expect(1); } } });",
        name: "引数が 3 つでない specIt は対象外",
      },
      {
        code: specIt("given: { run() { expect(1); } }"),
        name: "メソッド記法の run は対象外",
      },
    ],
  });
});

describe("no-waiting-in-when", () => {
  ruleTester.run("no-waiting-in-when", rules["no-waiting-in-when"], {
    invalid: [
      {
        code: specIt("when: { run: () => waitFor(() => x) }"),
        errors: 1,
        name: "when の waitFor は報告する",
      },
      {
        code: specIt("when: { run: () => screen.findByText('a') }"),
        errors: 1,
        name: "when の screen.findBy* は報告する",
      },
      {
        code: specIt("when: { run: () => findByText('a') }"),
        errors: 1,
        name: "when の findBy* は報告する",
      },
      {
        code: specIt("when: { run: () => within(row).findByText('a') }"),
        errors: 1,
        name: "任意のオブジェクトの findBy* も報告する",
      },
      {
        code: specIt(
          "when: { run: async () => { await screen.findByRole('a'); await waitFor(x); } }",
        ),
        errors: 1,
        name: "run ごとに最初の待機を 1 件だけ報告する",
      },
    ],
    valid: [
      {
        code: specIt("yields: { run: () => waitFor(() => x) }"),
        name: "yields の待機は許可する",
      },
      {
        code: specIt("when: { run: () => screen.findAllByText('a') }"),
        name: "findAllBy* は対象外",
      },
    ],
  });
});

describe("no-event-in-yields", () => {
  ruleTester.run("no-event-in-yields", rules["no-event-in-yields"], {
    invalid: [
      {
        code: specIt("yields: { run: () => { fireEvent.click(a); } }"),
        errors: 1,
        name: "yields の fireEvent.* は報告する",
      },
      {
        code: specIt("yields: { run: () => { fireEvent(a, e); } }"),
        errors: 1,
        name: "yields の fireEvent() は報告する",
      },
      {
        code: specIt(
          "yields: { run: async () => { await userEvent.click(a); await user.type(a, 'x'); } }",
        ),
        errors: 1,
        name: "run ごとに最初の操作を 1 件だけ報告する",
      },
      {
        code: specIt(
          "yields: [{ desc: 'a', run: () => { fireEvent.click(a); } }, { desc: 'b', run: () => { user.click(b); } }]",
        ),
        errors: 1,
        name: "配列の yields は最初に見つかった操作を 1 件だけ報告する",
      },
    ],
    valid: [
      {
        code: specIt("when: { run: () => fireEvent.click(a) }"),
        name: "when の操作は許可する",
      },
      {
        code: specIt("yields: { run: () => { a.user.click(x); } }"),
        name: "user 以外のオブジェクトの click は対象外",
      },
    ],
  });
});

describe("use-expression-when", () => {
  ruleTester.run("use-expression-when", rules["use-expression-when"], {
    invalid: [
      {
        code: specIt("when: { run: () => { a(); } }"),
        errors: 1,
        name: "ブロック本体のアロー関数は報告する",
      },
      {
        code: specIt("when: { run: async (x) => { await a(x); } }"),
        errors: 1,
        name: "async でもブロック本体なら報告する",
      },
      {
        code: specIt("when: { run: async function () { a(); } }"),
        errors: 1,
        name: "function 式も報告する",
      },
    ],
    valid: [
      {
        code: specIt("when: { run: () => a() }"),
        name: "式本体のアロー関数は許可する",
      },
      {
        code: specIt("when: { run: async () => a() }"),
        name: "async の式本体も許可する",
      },
      {
        code: specIt("given: { run: () => { a(); } }"),
        name: "given のブロック本体は対象外",
      },
    ],
  });
});

describe("no-raw-vitest-test", () => {
  ruleTester.run("no-raw-vitest-test", rules["no-raw-vitest-test"], {
    invalid: [
      {
        code: "it('a', () => {});",
        errors: 1,
        name: "it の呼び出しは報告する",
      },
      {
        code: "test('a', () => {});",
        errors: 1,
        name: "test の呼び出しは報告する",
      },
      {
        code: "import { it } from 'vitest';",
        errors: 1,
        name: "it の import は 1 件として報告する",
      },
      {
        code: "/x/.test(s);",
        errors: 1,
        name: "メソッド名の test も識別子なので報告する",
      },
      {
        code: "const f = (it) => it;",
        errors: 2,
        name: "it という名前の引数と参照をそれぞれ報告する",
      },
    ],
    valid: [
      { code: "specIt(spec, 'a', {});", name: "specIt は許可する" },
      {
        code: "describe.each([])('x', () => {});",
        name: "describe は許可する",
      },
    ],
  });
});
