import type { CreateRule } from "@oxlint/plugins";
import { isPlainBlockFunction } from "./ast.ts";
import { messageOf } from "./messages.ts";
import { phaseRuns } from "./phases.ts";

/** The when of specIt and specPlay is one action: an expression body, not a block body. */
export const useExpressionWhen: CreateRule = {
  create: (context) => ({
    CallExpression: (node) => {
      for (const run of phaseRuns(node, "when").filter(isPlainBlockFunction)) {
        context.report({
          message: messageOf("whenBlockBody", context.settings),
          node: run,
        });
      }
    },
  }),
  meta: {
    docs: {
      description:
        "Require the when of specIt and specPlay to have an expression body",
    },
    schema: [],
    type: "suggestion",
  },
};
