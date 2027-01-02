import type { CreateRule } from "@oxlint/plugins";
import { descendants, isCallTo, isMemberCallTo, type Node } from "./ast.ts";
import { messageOf } from "./messages.ts";
import { phaseRuns } from "./phases.ts";

/** `fireEvent(...)`, `fireEvent.*(...)`, `userEvent.*(...)` and `user.*(...)`. */
const isEvent = (node: Node) =>
  isCallTo(node, "fireEvent") ||
  isMemberCallTo(node, /^(fireEvent|userEvent|user)$/, /.*/);

/**
 * No interactions (fireEvent / userEvent) in the yields of specIt and specPlay.
 * Reports the first one of each call, even when yields is an array.
 */
export const noEventInYields: CreateRule = {
  create: (context) => ({
    CallExpression: (node) => {
      const event = phaseRuns(node, "yields")
        .map((run) => descendants(run).find(isEvent))
        .find((found) => found !== undefined);
      if (event) {
        context.report({
          message: messageOf("eventInYields", context.settings),
          node: event,
        });
      }
    },
  }),
  meta: {
    docs: {
      description:
        "Disallow fireEvent and userEvent in the yields of specIt and specPlay",
    },
    schema: [],
    type: "problem",
  },
};
