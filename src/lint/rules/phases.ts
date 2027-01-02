import type { ESTree } from "@oxlint/plugins";
import { isIdentifier, type Node, propertyValue } from "./ast.ts";

export type Phase = "given" | "when" | "yields";

/**
 * The `run` values of one phase of `specIt(spec, key, { given, when, yields })`
 * or `specPlay(spec, key, { given, when, yields })`, which take the same phases.
 * Only calls with exactly three arguments whose third is an object literal are read.
 * `yields` may be one `{ desc, run }` or an array of them.
 */
export const phaseRuns = (
  call: ESTree.CallExpression,
  phase: Phase,
): Node[] => {
  if (
    !isIdentifier(call.callee, /^spec(It|Play)$/) ||
    call.arguments.length !== 3
  ) {
    return [];
  }
  const [, , options] = call.arguments;
  if (!options) return [];
  const value = propertyValue(options, phase);
  if (!value) return [];
  const phaseObjects =
    phase === "yields" && value.type === "ArrayExpression"
      ? value.elements.filter(
          (element): element is ESTree.ObjectExpression =>
            element?.type === "ObjectExpression",
        )
      : [value];
  return phaseObjects
    .map((object) => propertyValue(object, "run"))
    .filter((run): run is Node => run !== undefined);
};
