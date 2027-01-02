import type { CreateRule } from "@oxlint/plugins";
import { descendants, isCallTo, isIdentifier, type Node } from "./ast.ts";
import { messageOf } from "./messages.ts";
import { phaseRuns } from "./phases.ts";

/** `waitFor(...)`, `findBy*(...)` and `<any object>.findBy*(...)`, such as `within(row).findByText(...)`. */
const isWaiting = (node: Node) =>
  isCallTo(node, "waitFor") ||
  isCallTo(node, /^findBy/) ||
  (node.type === "CallExpression" &&
    node.callee.type === "MemberExpression" &&
    !node.callee.computed &&
    isIdentifier(node.callee.property, /^findBy/));

/** No waiting (waitFor / findBy* queries) in the when of specIt and specPlay. Reports the first one of each run. */
export const noWaitingInWhen: CreateRule = {
  create: (context) => ({
    CallExpression: (node) => {
      for (const run of phaseRuns(node, "when")) {
        const waiting = descendants(run).find(isWaiting);
        if (waiting) {
          context.report({
            message: messageOf("waitingInWhen", context.settings),
            node: waiting,
          });
        }
      }
    },
  }),
  meta: {
    docs: {
      description:
        "Disallow waitFor and findBy* queries in the when of specIt and specPlay",
    },
    schema: [],
    type: "problem",
  },
};
