import type { CreateRule } from "@oxlint/plugins";
import { descendants, isCallTo } from "./ast.ts";
import { messageOf } from "./messages.ts";
import { phaseRuns } from "./phases.ts";

const MESSAGE_IDS = { given: "expectInGiven", when: "expectInWhen" } as const;

/** No `expect(...)` in the given and when of specIt and specPlay. Reports the first one of each phase. */
export const noExpectInGivenWhen: CreateRule = {
  create: (context) => ({
    CallExpression: (node) => {
      for (const phase of ["given", "when"] as const) {
        for (const run of phaseRuns(node, phase)) {
          const expectCall = descendants(run).find((child) =>
            isCallTo(child, "expect"),
          );
          if (expectCall) {
            context.report({
              message: messageOf(MESSAGE_IDS[phase], context.settings),
              node: expectCall,
            });
          }
        }
      }
    },
  }),
  meta: {
    docs: {
      description:
        "Disallow expect in the given and when of specIt and specPlay",
    },
    schema: [],
    type: "problem",
  },
};
