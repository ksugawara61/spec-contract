import { describe, expect, expectTypeOf, it } from "vitest";
import {
  defineScenario,
  defineSpec,
  formatScenarioStep,
  formatSpecCase,
} from "./index.ts";

describe("defineSpec", () => {
  it("caseId が featureId とケースキーを連結した仕様 ID を返す", () => {
    const spec = defineSpec("todo-add", {
      "submit.ok": {
        given: "タイトルを入力済み",
        when: "フォームを送信する",
        yields: "やることが作成され前の画面に戻る",
      },
    });

    expect(spec.caseId("submit.ok")).toBe("todo-add.submit.ok");
  });

  it("仕様文をリテラル型のまま保つ", () => {
    const spec = defineSpec("todo-add", {
      "submit.ok": {
        given: "タイトルを入力済み",
        when: "フォームを送信する",
        yields: "やることが作成され前の画面に戻る",
      },
    });

    expectTypeOf(spec.cases["submit.ok"]).toEqualTypeOf<{
      readonly given: "タイトルを入力済み";
      readonly when: "フォームを送信する";
      readonly yields: "やることが作成され前の画面に戻る";
    }>();
  });

  it("複数 yields をタプル型のまま保つ", () => {
    const spec = defineSpec("todo-add", {
      "validation.title-required": {
        given: "タイトルが未入力",
        when: "フォームを送信する",
        yields: ["バリデーションエラーが表示される", "送信されない"],
      },
    });

    expectTypeOf(spec.cases["validation.title-required"].yields).toEqualTypeOf<
      readonly ["バリデーションエラーが表示される", "送信されない"]
    >();
  });
});

describe("formatSpecCase", () => {
  it.each([
    [
      "given がある場合は Given / When / Then を並べる",
      {
        given: "タイトルを入力済み",
        when: "フォームを送信する",
        yields: "やることが作成され前の画面に戻る",
      },
      "Given タイトルを入力済み / When フォームを送信する / Then やることが作成され前の画面に戻る",
    ],
    [
      "given が無い場合は When / Then だけを並べる",
      {
        when: "追加画面を開く",
        yields: "入力フォームが表示される",
      },
      "When 追加画面を開く / Then 入力フォームが表示される",
    ],
    [
      "複数 yields を Then X / And Y 形式でフォーマットする",
      {
        given: "タイトルが未入力",
        when: "フォームを送信する",
        yields: ["バリデーションエラーが表示される", "送信されない"],
      },
      "Given タイトルが未入力 / When フォームを送信する / Then バリデーションエラーが表示される / And 送信されない",
    ],
  ])("%s", (_name, specCase, expected) => {
    expect(formatSpecCase(specCase)).toBe(expected);
  });
});

describe("defineScenario", () => {
  it("シナリオ ID と宣言をそのまま持つ", () => {
    const scenario = defineScenario("read-post", {
      description: "一覧から記事を開く",
      given: "記事一覧を開いている",
      steps: [{ when: "記事を押す", yields: "記事の詳細が表示される" }],
    });

    expect(scenario).toEqual({
      description: "一覧から記事を開く",
      given: "記事一覧を開いている",
      scenarioId: "read-post",
      steps: [{ when: "記事を押す", yields: "記事の詳細が表示される" }],
    });
  });

  it("文をリテラル型のまま保つ", () => {
    const scenario = defineScenario("read-post", {
      description: "一覧から記事を開く",
      given: "記事一覧を開いている",
      steps: [{ when: "記事を押す", yields: "記事の詳細が表示される" }],
    });

    expectTypeOf(scenario.steps[0].when).toEqualTypeOf<"記事を押す">();
    expectTypeOf(scenario.description).toEqualTypeOf<"一覧から記事を開く">();
  });
});

describe("formatScenarioStep", () => {
  it("When / Then / And の 1 行にする", () => {
    expect(
      formatScenarioStep({
        when: "一覧に戻る",
        yields: ["一覧が表示される", "既読になる"],
      }),
    ).toBe("When 一覧に戻る / Then 一覧が表示される / And 既読になる");
  });
});
