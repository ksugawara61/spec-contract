/**
 * Reads the scenarios a scenario file declares, without running it.
 *
 * Only literal values are read: `defineScenario("<id>", { description,
 * given, steps })` with string sentences.
 */
import type { CallExpression, Expression } from "oxc-parser";
import type { DeclaredScenario } from "../../domain/source/types.ts";
import type { ScenarioStep } from "../../domain/spec/scenario.ts";
import {
  programBodyOf,
  propertiesOf,
  sentencesOf,
  stringOf,
  topLevelCallsOf,
} from "./ast.ts";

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

/** The id and the definition object of `defineScenario("<id>", { … })` */
const argumentsOf = (call: CallExpression, fileName: string) => {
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
  return { definition: definitionArgument, scenarioId };
};

const scenarioOf = (
  call: CallExpression,
  fileName: string,
): DeclaredScenario => {
  const { definition, scenarioId } = argumentsOf(call, fileName);
  const where = `${fileName} (${scenarioId})`;
  const fields = new Map(propertiesOf(definition, where));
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
