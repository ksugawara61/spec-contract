/**
 * Finds, in a test file, the tests `spec-contract sync` manages: `it` or
 * `test` calls whose options carry the case's spec id in `meta`, such as
 * `it("…", { meta: { specContractCaseId: "todo-add.submit.ok" } }, () => {})`.
 * It also finds where new tests can go and the import from vitest.
 */
import { parseSync } from "oxc-parser";
import type { CallExpression, Expression, Program } from "oxc-parser";
import { SPEC_META_KEY } from "./meta.ts";

type Range = { start: number; end: number };

export type ManagedTest = {
  specId: string;
  title: string;
  /** The title's string literal */
  titleRange: Range;
  /** The whole statement, to remove the test */
  statementRange: Range;
  /** Inside the braces of the test function */
  bodyRange: Range;
  /** True while the body holds only comments, as generated */
  isSkeleton: boolean;
};

export type DescribeBlock = {
  name: string;
  /** Where the describe callback's braces are */
  openingBrace: number;
  closingBrace: number;
  /** The indent of the describe call itself */
  indent: string;
  specIds: string[];
};

export type VitestImport = {
  names: string[];
  /** The `{ … }` of the import, to rewrite it */
  specifiersRange: Range | undefined;
};

export type TestSource = {
  tests: ManagedTest[];
  describes: DescribeBlock[];
  vitestImport: VitestImport | undefined;
};

type AnyNode = { type: string; start: number; end: number };

const isNode = (value: unknown): value is AnyNode =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as { type?: unknown }).type === "string";

/** Calls every node with its parent, depth first */
const walk = (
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

const calleeName = (call: CallExpression): string | undefined =>
  call.callee.type === "Identifier" ? call.callee.name : undefined;

const stringOf = (node: unknown): string | undefined => {
  const literal = node as { type?: string; value?: unknown } | undefined;
  return literal?.type === "Literal" && typeof literal.value === "string"
    ? literal.value
    : undefined;
};

const propertyOf = (node: unknown, name: string): Expression | undefined => {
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

const functionBodyOf = (node: unknown) => {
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

const managedTestOf = (
  call: CallExpression,
  parent: AnyNode | undefined,
): ManagedTest | undefined => {
  const name = calleeName(call);
  if (
    (name !== "it" && name !== "test") ||
    parent?.type !== "ExpressionStatement"
  ) {
    return undefined;
  }
  const [titleNode, options, fn] = call.arguments;
  const title = stringOf(titleNode);
  const specId = stringOf(
    propertyOf(propertyOf(options, "meta"), SPEC_META_KEY),
  );
  const body = functionBodyOf(fn);
  if (title === undefined || specId === undefined || titleNode === undefined) {
    return undefined;
  }
  if (body === undefined) return undefined;
  return {
    bodyRange: { end: body.end - 1, start: body.start + 1 },
    isSkeleton: (body.body ?? []).length === 0,
    specId,
    statementRange: { end: parent.end, start: parent.start },
    title,
    titleRange: { end: titleNode.end, start: titleNode.start },
  };
};

const indentAt = (source: string, offset: number): string => {
  const lineStart = source.lastIndexOf("\n", offset - 1) + 1;
  return /^[ \t]*/.exec(source.slice(lineStart, offset))?.[0] ?? "";
};

const describeOf = (
  call: CallExpression,
  parent: AnyNode | undefined,
  source: string,
): (Omit<DescribeBlock, "specIds"> & { range: Range }) | undefined => {
  if (
    calleeName(call) !== "describe" ||
    parent?.type !== "ExpressionStatement"
  ) {
    return undefined;
  }
  const name = stringOf(call.arguments[0]);
  const body = functionBodyOf(call.arguments[1]);
  if (name === undefined || body === undefined) return undefined;
  return {
    closingBrace: body.end - 1,
    openingBrace: body.start,
    indent: indentAt(source, parent.start),
    name,
    range: { end: body.end, start: body.start },
  };
};

const vitestImportOf = (program: Program): VitestImport | undefined => {
  for (const statement of program.body) {
    if (
      statement.type !== "ImportDeclaration" ||
      statement.source.value !== "vitest" ||
      statement.importKind === "type"
    ) {
      continue;
    }
    const named = statement.specifiers.filter(
      (specifier) => specifier.type === "ImportSpecifier",
    );
    const first = named[0];
    const last = named.at(-1);
    return {
      names: named.map((specifier) => specifier.local.name),
      specifiersRange:
        first === undefined || last === undefined
          ? undefined
          : { end: last.end, start: first.start },
    };
  }
  return undefined;
};

export const readTestSource = (
  fileName: string,
  source: string,
): TestSource => {
  const { errors, program } = parseSync(fileName, source);
  if (errors.length > 0) {
    throw new Error(`${fileName}: ${errors[0]?.message ?? "parse error"}`);
  }
  const tests: ManagedTest[] = [];
  const describes: (Omit<DescribeBlock, "specIds"> & { range: Range })[] = [];
  walk(program as unknown as AnyNode, (node, parent) => {
    if (node.type !== "CallExpression") return;
    const call = node as unknown as CallExpression;
    const test = managedTestOf(call, parent);
    if (test !== undefined) tests.push(test);
    const describe = describeOf(call, parent, source);
    if (describe !== undefined) describes.push(describe);
  });
  return {
    describes: describes.map(({ range, ...describe }) => ({
      ...describe,
      specIds: tests
        .filter(
          ({ statementRange }) =>
            statementRange.start >= range.start &&
            statementRange.end <= range.end,
        )
        .map(({ specId }) => specId),
    })),
    tests,
    vitestImport: vitestImportOf(program),
  };
};
