/**
 * Reads the specs a spec file declares, without running it.
 *
 * Only literal values are read: `defineSpec("<feature id>", { … })` with
 * string keys and string (or string array) sentences. Anything else is an
 * error, so `spec-contract sync` never guesses.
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
import type { ScenarioStep, SpecCase } from "./index.ts";

export type DeclaredCase = {
  key: string;
  specId: string;
  specCase: SpecCase;
};

export type DeclaredSpec = {
  featureId: string;
  cases: DeclaredCase[];
};

export type DeclaredScenario = {
  scenarioId: string;
  description: string;
  given: string;
  steps: ScenarioStep[];
};

const stringOf = (node: Expression | undefined): string | undefined =>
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

const propertiesOf = (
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

const sentencesOf = (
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

const caseOf = (node: Expression, where: string): SpecCase => {
  if (node.type !== "ObjectExpression") {
    throw new Error(`${where}: the case must be an object literal`);
  }
  const fields = new Map(propertiesOf(node, where));
  const given = fields.get("given");
  const when = fields.get("when");
  const yields = fields.get("yields");
  const whenSentence = stringOf(when);
  if (whenSentence === undefined || yields === undefined) {
    throw new Error(`${where}: "when" and "yields" are required literals`);
  }
  const givenSentence = given === undefined ? undefined : stringOf(given);
  if (given !== undefined && givenSentence === undefined) {
    throw new Error(`${where}: "given" must be a string literal`);
  }
  return {
    ...(givenSentence === undefined ? {} : { given: givenSentence }),
    when: whenSentence,
    yields: sentencesOf(yields, where),
  };
};

const isCallOf = (node: Expression | null | undefined, callee: string) =>
  node?.type === "CallExpression" &&
  node.callee.type === "Identifier" &&
  node.callee.name === callee;

/** Every `<callee>(…)` call assigned to a top-level `const` */
const topLevelCallsOf = (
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

const programBodyOf = (fileName: string, source: string) => {
  const { errors, program } = parseSync(fileName, source);
  if (errors.length > 0) {
    throw new Error(`${fileName}: ${errors[0]?.message ?? "parse error"}`);
  }
  return program.body;
};

export const readDeclaredSpecs = (
  fileName: string,
  source: string,
): DeclaredSpec[] => {
  return topLevelCallsOf(programBodyOf(fileName, source), "defineSpec").map(
    (call) => {
      const [idArgument, casesArgument] = call.arguments;
      const featureId =
        idArgument?.type === "SpreadElement" ? undefined : stringOf(idArgument);
      if (
        featureId === undefined ||
        casesArgument?.type !== "ObjectExpression"
      ) {
        throw new Error(
          `${fileName}: defineSpec needs a string literal and an object literal`,
        );
      }
      return {
        cases: propertiesOf(casesArgument, fileName).map(([key, value]) => ({
          key,
          specCase: caseOf(value, `${fileName} (${featureId}.${key})`),
          specId: `${featureId}.${key}`,
        })),
        featureId,
      };
    },
  );
};

const stepOf = (node: Expression | null, where: string): ScenarioStep => {
  if (node?.type !== "ObjectExpression") {
    throw new Error(`${where}: every step must be an object literal`);
  }
  const fields = new Map(propertiesOf(node, where));
  const when = stringOf(fields.get("when"));
  const yields = fields.get("yields");
  if (when === undefined || yields === undefined) {
    throw new Error(`${where}: "when" and "yields" are required literals`);
  }
  return { when, yields: sentencesOf(yields, where) };
};

const scenarioOf = (
  call: CallExpression,
  fileName: string,
): DeclaredScenario => {
  const [idArgument, definitionArgument] = call.arguments;
  const scenarioId =
    idArgument?.type === "SpreadElement" ? undefined : stringOf(idArgument);
  if (
    scenarioId === undefined ||
    definitionArgument?.type !== "ObjectExpression"
  ) {
    throw new Error(
      `${fileName}: defineScenario needs a string literal and an object literal`,
    );
  }
  const where = `${fileName} (${scenarioId})`;
  const fields = new Map(propertiesOf(definitionArgument, where));
  const description = stringOf(fields.get("description"));
  const given = stringOf(fields.get("given"));
  const steps = fields.get("steps");
  if (
    description === undefined ||
    given === undefined ||
    steps?.type !== "ArrayExpression"
  ) {
    throw new Error(
      `${where}: "description", "given" and "steps" are required literals`,
    );
  }
  return {
    description,
    given,
    scenarioId,
    steps: steps.elements.map((element, index) =>
      stepOf(
        element?.type === "SpreadElement" ? null : element,
        `${where} step ${index + 1}`,
      ),
    ),
  };
};

/** Reads the `defineScenario(…)` calls of a scenario file, without running it */
export const readDeclaredScenarios = (
  fileName: string,
  source: string,
): DeclaredScenario[] =>
  topLevelCallsOf(programBodyOf(fileName, source), "defineScenario").map(
    (call) => scenarioOf(call, fileName),
  );
