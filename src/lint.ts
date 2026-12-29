import { createRequire } from "node:module";
import type { CreateRule } from "@oxlint/plugins";
import { noEventInYields } from "./lint/rules/no-event-in-yields.ts";
import { noExpectInGivenWhen } from "./lint/rules/no-expect-in-given-when.ts";
import { noRawVitestTest } from "./lint/rules/no-raw-vitest-test.ts";
import { noWaitingInWhen } from "./lint/rules/no-waiting-in-when.ts";
import { useExpressionWhen } from "./lint/rules/use-expression-when.ts";

const { version } = createRequire(import.meta.url)("../package.json") as {
  version: string;
};

export type SpecContractLintPlugin = {
  meta: { name: string; version: string };
  rules: Record<
    | "no-event-in-yields"
    | "no-expect-in-given-when"
    | "no-raw-vitest-test"
    | "no-waiting-in-when"
    | "use-expression-when",
    CreateRule
  >;
};

const plugin: SpecContractLintPlugin = {
  meta: { name: "spec-contract", version },
  rules: {
    "no-event-in-yields": noEventInYields,
    "no-expect-in-given-when": noExpectInGivenWhen,
    "no-raw-vitest-test": noRawVitestTest,
    "no-waiting-in-when": noWaitingInWhen,
    "use-expression-when": useExpressionWhen,
  },
};

export default plugin;
