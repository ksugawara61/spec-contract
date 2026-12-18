/**
 * Reads the specs a spec file declares, without running it.
 *
 * Only literal values are read: `defineSpec("<feature id>", { … })` with
 * string keys and string (or string array) sentences.
 */
import type { Expression } from "oxc-parser";
import type { DeclaredSpec } from "../../domain/source/types.ts";
import type { SpecCase } from "../../domain/spec/spec.ts";
import {
  programBodyOf,
  propertiesOf,
  sentencesOf,
  stringOf,
  topLevelCallsOf,
} from "./ast.ts";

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
