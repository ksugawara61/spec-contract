import type { CreateRule } from "@oxlint/plugins";
import { type Node, startOf } from "./ast.ts";
import { messageOf } from "./messages.ts";

/**
 * Shorthand such as `import { it }` or `{ it }` puts two identifiers at the same place.
 * To report each place in the source once, skip the one visited second.
 */
const isShorthandDuplicate = (node: Node) => {
  const { parent } = node as Node & { parent: Node };
  if (parent.type === "ImportSpecifier" || parent.type === "ExportSpecifier") {
    const self =
      parent.type === "ImportSpecifier" ? parent.imported : parent.exported;
    return (
      node === self &&
      parent.local !== self &&
      startOf(parent.local) === startOf(self)
    );
  }
  return parent.type === "Property" && parent.shorthand && parent.key === node;
};

/**
 * Spec tests use specIt / specIt.each only. Every identifier named it or test is reported:
 * calls, imports, property names and variables.
 */
export const noRawVitestTest: CreateRule = {
  create: (context) => ({
    Identifier: (node) => {
      if (node.name !== "it" && node.name !== "test") return;
      if (isShorthandDuplicate(node)) return;
      context.report({
        message: messageOf("rawTest", context.settings),
        node,
      });
    },
  }),
  meta: {
    docs: { description: "Disallow plain it and test in spec tests" },
    schema: [],
    type: "problem",
  },
};
