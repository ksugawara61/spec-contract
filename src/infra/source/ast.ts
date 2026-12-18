/**
 * Reads literal values from a source file parsed by oxc, for the readers of
 * spec and scenario files. Anything that is not a literal is an error, so
 * `spec-contract sync` never guesses.
 */
import { parseSync } from "oxc-parser";
import type {
  CallExpression,
  Directive,
  Expression,
  ObjectExpression,
  ObjectProperty,
  Statement,
} from "oxc-parser";

export const stringOf = (node: Expression | undefined): string | undefined =>
  node?.type === "Literal" && typeof node.value === "string"
    ? node.value
    : undefined;

const keyOf = (property: ObjectProperty): string | undefined => {
  if (property.computed) return undefined;
  if (property.key.type === "Identifier") return property.key.name;
  return property.key.type === "Literal" &&
    typeof property.key.value === "string"
    ? property.key.value
    : undefined;
};

export const propertiesOf = (
  object: ObjectExpression,
  where: string,
): [string, Expression][] =>
  object.properties.map((property) => {
    const key =
      property.type === "Property" &&
      property.kind === "init" &&
      !property.method
        ? keyOf(property as ObjectProperty)
        : undefined;
    if (property.type !== "Property" || key === undefined) {
      throw new Error(`${where}: every key must be a literal`);
    }
    return [key, property.value];
  });

export const sentencesOf = (
  node: Expression,
  where: string,
): string | readonly string[] => {
  const sentence = stringOf(node);
  if (sentence !== undefined) return sentence;
  if (node.type === "ArrayExpression") {
    return node.elements.map((element) => {
      const item =
        element === null || element.type === "SpreadElement"
          ? undefined
          : stringOf(element);
      if (item === undefined) {
        throw new Error(`${where}: every sentence must be a string literal`);
      }
      return item;
    });
  }
  throw new Error(`${where}: every sentence must be a string literal`);
};

const isCallOf = (node: Expression | null | undefined, callee: string) =>
  node?.type === "CallExpression" &&
  node.callee.type === "Identifier" &&
  node.callee.name === callee;

/** Every `<callee>(…)` call assigned to a top-level `const` */
export const topLevelCallsOf = (
  body: (Directive | Statement)[],
  callee: string,
): CallExpression[] =>
  body.flatMap((statement) => {
    const declaration =
      statement.type === "ExportNamedDeclaration"
        ? statement.declaration
        : statement;
    if (declaration?.type !== "VariableDeclaration") return [];
    return declaration.declarations.flatMap(({ init }) =>
      init?.type === "CallExpression" && isCallOf(init, callee) ? [init] : [],
    );
  });

export const programBodyOf = (fileName: string, source: string) => {
  const { errors, program } = parseSync(fileName, source);
  if (errors.length > 0) {
    throw new Error(`${fileName}: ${errors[0]?.message ?? "parse error"}`);
  }
  return program.body;
};
