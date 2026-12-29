import type { ESTree } from "@oxlint/plugins";

export type Node = ESTree.Node;

const isNode = (value: unknown): value is Node =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as { type?: unknown }).type === "string";

const childNodes = (node: Node): Node[] =>
  Object.entries(node).flatMap(([key, value]) => {
    if (key === "parent") return [];
    if (Array.isArray(value)) return value.filter(isNode);
    return isNode(value) ? [value] : [];
  });

/** The node itself and its descendants, depth first, in source order. */
export const descendants = (node: Node): Node[] => [
  node,
  ...childNodes(node).flatMap(descendants),
];

export const isIdentifier = (
  node: Node | null | undefined,
  name?: string | RegExp,
): node is ESTree.IdentifierReference => {
  if (node?.type !== "Identifier") return false;
  if (name === undefined) return true;
  return typeof name === "string" ? node.name === name : name.test(node.name);
};

/** A call whose callee is the identifier `name` (a string matches exactly). */
export const isCallTo = (node: Node, name: string | RegExp): boolean =>
  node.type === "CallExpression" && isIdentifier(node.callee, name);

/** A call of the form `object.property(...)`, where both are identifiers. */
export const isMemberCallTo = (
  node: Node,
  object: string | RegExp,
  property: string | RegExp,
): boolean =>
  node.type === "CallExpression" &&
  node.callee.type === "MemberExpression" &&
  !node.callee.computed &&
  isIdentifier(node.callee.object, object) &&
  isIdentifier(node.callee.property, property);

/**
 * A function with a `{ ... }` body and neither a return type nor type parameters.
 * Expression-bodied arrow functions are not block functions.
 */
export const isPlainBlockFunction = (node: Node): boolean =>
  (node.type === "ArrowFunctionExpression" ||
    node.type === "FunctionExpression") &&
  node.body?.type === "BlockStatement" &&
  !node.returnType &&
  !node.typeParameters;

/**
 * The value of the `name: value` property of an object literal.
 * String keys, computed keys and methods (`name() {}`) are not read.
 */
export const propertyValue = (object: Node, name: string): Node | undefined => {
  if (object.type !== "ObjectExpression") return undefined;
  const property = object.properties.find(
    (item): item is ESTree.ObjectProperty =>
      item.type === "Property" &&
      !item.computed &&
      !item.method &&
      isIdentifier(item.key, name),
  );
  return property?.value;
};

/** Where a node starts in the source. oxlint gives `start`, ESLint parsers give `range`. */
export const startOf = (node: Node): number | undefined => {
  const { range, start } = node as { range?: [number, number]; start?: number };
  return start ?? range?.[0];
};
