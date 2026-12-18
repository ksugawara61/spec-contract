/**
 * Finds, in a test file, the tests `spec-contract sync` manages: `it` or
 * `test` calls whose options carry the case's spec id in `meta`, such as
 * `it("…", { meta: { specContractCaseId: "todo-add.submit.ok" } }, () => {})`.
 * It also finds where new tests can go and the import from vitest.
 */
import { parseSync } from "oxc-parser";
import type { CallExpression, Program } from "oxc-parser";
import type {
  DescribeBlock,
  ManagedTest,
  Range,
  TestSource,
  VitestImport,
} from "../../domain/source/types.ts";
import { SPEC_META_KEY } from "../../domain/spec/meta.ts";
import {
  type AnyNode,
  calleeName,
  functionBodyOf,
  indentAt,
  propertyOf,
  stringOf,
  walk,
} from "./test-ast.ts";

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
