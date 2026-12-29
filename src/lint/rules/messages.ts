export type Locale = "en" | "ja";

export type MessageId =
  | "eventInYields"
  | "expectInGiven"
  | "expectInWhen"
  | "rawTest"
  | "waitingInWhen"
  | "whenBlockBody";

const en: Record<MessageId, string> = {
  eventInYields:
    "Do not interact in yields. yields only asserts; move the interaction to when.",
  expectInGiven:
    "Do not call expect in given. given only sets up the precondition; move the assertion to yields.",
  expectInWhen:
    "Do not call expect in when. when only performs the action; move the assertion to yields.",
  rawTest:
    "Do not use plain it / test in a spec test. Use specIt / specIt.each, and move unit tests of pure functions to a separate test file.",
  waitingInWhen:
    "Do not wait in when. when only performs the action; move assertions that wait to yields.",
  whenBlockBody:
    "Do not give when a block body. Make it one action as an expression body, such as run: async () => user.click(...).",
};

const ja: Record<MessageId, string> = {
  eventInYields:
    "yields 内で操作することは禁止されています。yields は検証だけを行い、操作は when に移してください。",
  expectInGiven:
    "given 内で expect を呼ぶことは禁止されています。given は前提の構築だけを行い、検証は yields に移してください。",
  expectInWhen:
    "when 内で expect を呼ぶことは禁止されています。when は操作だけを行い、検証は yields に移してください。",
  rawTest:
    "仕様テストで素の it / test を使うことは禁止されています。仕様テストは specIt / specIt.each を使い、純粋関数の単体テストは別のテストファイルに分離してください。",
  waitingInWhen:
    "when 内で待機することは禁止されています。when は操作だけを行い、待機を伴う検証は yields に移してください。",
  whenBlockBody:
    "when にブロック本体を書くことは禁止されています。when は操作 1 つの式本体にし、await が必要な場合は run: async () => user.click(...) のように書いてください。",
};

/** The locale in `settings["spec-contract"].locale`, English by default. */
const localeOf = (settings: unknown): Locale => {
  const shared = (settings as { "spec-contract"?: { locale?: unknown } })?.[
    "spec-contract"
  ];
  return shared?.locale === "ja" ? "ja" : "en";
};

export const messageOf = (id: MessageId, settings: unknown): string =>
  (localeOf(settings) === "ja" ? ja : en)[id];
