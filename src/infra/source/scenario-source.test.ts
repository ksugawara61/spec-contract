import { describe, expect, it } from "vitest";
import { readDeclaredScenarios } from "./scenario-source.ts";

describe("readDeclaredScenarios", () => {
  it("defineScenario の宣言を実行せずに読む", () => {
    const source = `
      import { defineScenario } from "spec-contract";
      export const scenario = defineScenario("read-post", {
        description: "一覧から記事を開く",
        given: "記事一覧を開いている",
        steps: [
          { when: "記事を押す", yields: "記事の詳細が表示される" },
          { when: "一覧に戻る", yields: ["一覧が表示される", "既読になる"] },
        ],
      });
    `;

    expect(readDeclaredScenarios("scenario.ts", source)).toEqual([
      {
        description: "一覧から記事を開く",
        given: "記事一覧を開いている",
        scenarioId: "read-post",
        steps: [
          { when: "記事を押す", yields: "記事の詳細が表示される" },
          { when: "一覧に戻る", yields: ["一覧が表示される", "既読になる"] },
        ],
      },
    ]);
  });

  it("リテラルでない値はエラーにする", () => {
    const source = `
      export const scenario = defineScenario("read-post", {
        description,
        given: "記事一覧を開いている",
        steps: [],
      });
    `;

    expect(() => readDeclaredScenarios("scenario.ts", source)).toThrow(
      '"description", "given" and "steps" are required literals',
    );
  });
});
