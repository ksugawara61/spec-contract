/**
 * Walks a test file parsed by oxc and reads the shapes `spec-contract sync`
 * looks for, without trusting the node types.
 */
import type { CallExpression, Expression } from "oxc-parser";

export type AnyNode = { type: string; start: number; end: number };

const isNode = (value: unknown): value is AnyNode =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as { type?: unknown }).type === "string";

/** Calls every node with its parent, depth first */
export const walk = (
  node: AnyNode,
  visit: (node: AnyNode, parent: AnyNode | undefined) => void,
  parent?: AnyNode,
): void => {
  visit(node, parent);
  for (const value of Object.values(node)) {
    const children = Array.isArray(value) ? value : [value];
    for (const child of children) {
      if (isNode(child)) walk(child, visit, node);
    }
  }
};

export const calleeName = (call: CallExpression): string | undefined =>
  call.callee.type === "Identifier" ? call.callee.name : undefined;

export const stringOf = (node: unknown): string | undefined => {
  const literal = node as { type?: string; value?: unknown } | undefined;
  return literal?.type === "Literal" && typeof literal.value === "string"
    ? literal.value
    : undefined;
};

export const propertyOf = (
  node: unknown,
  name: string,
): Expression | undefined => {
  const object = node as { type?: string; properties?: unknown[] } | undefined;
  if (object?.type !== "ObjectExpression") return undefined;
  for (const property of object.properties ?? []) {
    const { key, type, value } = property as {
      key?: { name?: string; value?: unknown };
      type: string;
      value?: Expression;
    };
    if (type === "Property" && (key?.name === name || key?.value === name)) {
      return value;
    }
  }
  return undefined;
};

export const functionBodyOf = (node: unknown) => {
  const fn = node as
    | {
        type?: string;
        body?: { type: string; start: number; end: number; body?: unknown[] };
      }
    | undefined;
  const isFunction =
    fn?.type === "ArrowFunctionExpression" || fn?.type === "FunctionExpression";
  return isFunction && fn.body?.type === "BlockStatement" ? fn.body : undefined;
};

export const indentAt = (source: string, offset: number): string => {
  const lineStart = source.lastIndexOf("\n", offset - 1) + 1;
  return /^[ \t]*/.exec(source.slice(lineStart, offset))?.[0] ?? "";
};
