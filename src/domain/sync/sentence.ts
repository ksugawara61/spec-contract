/**
 * How `spec-contract sync` words a case: the test's title as one natural
 * sentence, and one comment per phase for the body.
 */
import type { SpecCase } from "../spec/spec.ts";

export type SyncLocale = "en" | "ja";

export const SYNC_LOCALES: readonly SyncLocale[] = ["en", "ja"];

const yieldsListOf = ({ yields }: SpecCase): readonly string[] =>
  typeof yields === "string" ? [yields] : yields;

/** "a, b and c" */
const joinEnglish = (items: readonly string[]): string =>
  items.length <= 1
    ? (items[0] ?? "")
    : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

/**
 * The test's title.
 *
 * - en: `given a title is entered, when submit the form, then the todo is created and the screen goes back`
 * - ja: `タイトルを入力済みの状態で、フォームを送信すると、やることが作成される、前の画面に戻る`
 */
export const testTitleOf = (specCase: SpecCase, locale: SyncLocale): string => {
  const { given, when } = specCase;
  const yields = yieldsListOf(specCase);
  if (locale === "ja") {
    return [
      ...(given === undefined ? [] : [`${given}の状態で`]),
      `${when}と`,
      ...yields,
    ].join("、");
  }
  return [
    ...(given === undefined ? [] : [`given ${given}`]),
    `when ${when}`,
    `then ${joinEnglish(yields)}`,
  ].join(", ");
};

const LABELS = {
  en: { and: "And", given: "Given", outcome: "Then", when: "When" },
  ja: { and: "結果:", given: "前提:", outcome: "結果:", when: "操作:" },
} as const;

/** One comment line per phase, for the body of a new test */
export const phaseLinesOf = (
  specCase: SpecCase,
  locale: SyncLocale,
): string[] => {
  const labels = LABELS[locale];
  return [
    ...(specCase.given === undefined
      ? []
      : [`// ${labels.given} ${specCase.given}`]),
    `// ${labels.when} ${specCase.when}`,
    ...yieldsListOf(specCase).map(
      (y, i) => `// ${i === 0 ? labels.outcome : labels.and} ${y}`,
    ),
  ];
};
