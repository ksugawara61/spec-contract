import { describe, expect, expectTypeOf, it } from "vitest";
import type { TestContext } from "vitest";
import { defineSpec } from "./index.ts";
import { type SpecItPhase, type SpecItPhases, specIt } from "./vitest.ts";

const spec = defineSpec("todo-add", {
  "render.form": {
    when: "追加画面を開く",
    yields: "タイトルを入力できるフォームが表示される",
  },
  "submit.ok": {
    given: "タイトルを入力済み",
    when: "フォームを送信する",
    yields: "やることが作成され前の画面に戻る",
  },
  "validation.title-required": {
    given: "タイトルが未入力",
    when: "フォームを送信する",
    yields: ["バリデーションエラーが表示される", "送信されない"],
  },
});

type SubmitOkCase = (typeof spec)["cases"]["submit.ok"];
type RenderFormCase = (typeof spec)["cases"]["render.form"];
type ValidationCase = (typeof spec)["cases"]["validation.title-required"];

describe("SpecItPhases", () => {
  it("各フェーズの desc は spec.ts の仕様文のリテラル型になる", () => {
    expectTypeOf<
      SpecItPhases<SubmitOkCase, undefined, string>["when"]["desc"]
    >().toEqualTypeOf<"フォームを送信する">();
    expectTypeOf<
      SpecItPhases<SubmitOkCase, undefined, string>["yields"]["desc"]
    >().toEqualTypeOf<"やることが作成され前の画面に戻る">();
  });

  it("yields の run は when / given の戻り値とテストコンテキストだけを受け取る", () => {
    expectTypeOf<
      Parameters<
        SpecItPhases<SubmitOkCase, { title: string }, number>["yields"]["run"]
      >
    >().toEqualTypeOf<[number, { title: string }, TestContext]>();
  });

  it("given を宣言していないケースの given の戻り値は undefined になる", () => {
    expectTypeOf<
      Parameters<SpecItPhases<RenderFormCase, undefined, number>["when"]["run"]>
    >().toEqualTypeOf<[undefined, TestContext]>();
  });

  it("given を宣言したケースは given フェーズを省略できない", () => {
    expectTypeOf<{
      when: SpecItPhase<"フォームを送信する", () => string>;
      yields: SpecItPhase<"やることが作成され前の画面に戻る", () => void>;
    }>().not.toExtend<SpecItPhases<SubmitOkCase, undefined, string>>();
  });

  it("given を宣言していないケースは given フェーズを書けない", () => {
    expectTypeOf<
      SpecItPhases<RenderFormCase, undefined, string>["given"]
    >().toEqualTypeOf<undefined>();
  });

  it("複数 yields の各要素の desc はタプルの各リテラル型になる", () => {
    type Yields = SpecItPhases<ValidationCase, undefined, string>["yields"];
    expectTypeOf<
      Yields[0]["desc"]
    >().toEqualTypeOf<"バリデーションエラーが表示される">();
    expectTypeOf<Yields[1]["desc"]>().toEqualTypeOf<"送信されない">();
  });

  it("複数 yields の各要素の run は when / given の戻り値とテストコンテキストを受け取る", () => {
    type Yields = SpecItPhases<
      ValidationCase,
      { title: string },
      number
    >["yields"];
    expectTypeOf<Parameters<Yields[0]["run"]>>().toEqualTypeOf<
      [number, { title: string }, TestContext]
    >();
  });
});

describe("specIt with destructured parameters", () => {
  const destructured = defineSpec("destructured", {
    many: {
      given: "a title",
      when: "add it",
      yields: ["it is created", "the input is cleared"],
    },
  });

  specIt(destructured, "many", {
    given: { desc: "a title", run: () => ({ title: "milk" }) },
    when: {
      desc: "add it",
      run: ({ title }) => ({ created: [title], input: "" }),
    },
    yields: [
      {
        desc: "it is created",
        run: ({ created }, { title }) => {
          expect(created).toEqual([title]);
        },
      },
      {
        desc: "the input is cleared",
        run: ({ input }) => {
          expect(input).toBe("");
        },
      },
    ],
  });

  specIt.each(destructured, "many")([{ name: "row", title: "egg" }], {
    given: { desc: "a title", run: ({ title }) => ({ title }) },
    when: {
      desc: "add it",
      run: (_row, { title }) => ({ created: [title], input: "" }),
    },
    yields: [
      {
        desc: "it is created",
        run: ({ title }, { created }) => {
          expect(created).toEqual([title]);
        },
      },
      {
        desc: "the input is cleared",
        run: (_row, { input }) => {
          expect(input).toBe("");
        },
      },
    ],
  });

  it("still requires every sentence of yields, in order", () => {
    expectTypeOf<
      SpecItPhases<
        (typeof destructured)["cases"]["many"],
        unknown,
        unknown
      >["yields"]
    >().toExtend<
      readonly [{ desc: "it is created" }, { desc: "the input is cleared" }]
    >();
  });
});
