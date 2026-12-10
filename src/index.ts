/**
 * The bundler-safe entry point: it imports nothing, so a spec.ts can be loaded
 * by Storybook, a browser bundle or any test runner without pulling in vitest
 * or Node.js modules. `.oxlintrc.json` enforces this with `file-contract`.
 */

/**
 * One case of a spec, in Gherkin's Given / When / Then.
 *
 * Then is named `yields` so that keys sorted alphabetically
 * (`given` < `when` < `yields`) still read in Gherkin order.
 * `formatSpecCase` prints it as `Then …`.
 */
export type SpecCase = {
  /** The precondition. Omit it for a case without one. */
  given?: string;
  /** The action. One per case. */
  when: string;
  /** The observable outcome (Gherkin's Then). Use an array for several outcomes. */
  yields: string | readonly string[];
};

export type SpecCases = Record<string, SpecCase>;

export type Spec<FeatureId extends string, Cases extends SpecCases> = {
  featureId: FeatureId;
  cases: Cases;
  caseId: <Key extends keyof Cases & string>(key: Key) => `${FeatureId}.${Key}`;
};

/**
 * Declares the spec of one feature.
 *
 * `Cases` is a `const` type parameter, so every sentence keeps its literal
 * type. `specIt` requires the sentences in a test to equal these literals,
 * so editing only one side fails the typecheck.
 */
export const defineSpec = <
  FeatureId extends string,
  const Cases extends SpecCases,
>(
  featureId: FeatureId,
  cases: Cases,
): Spec<FeatureId, Cases> => ({
  caseId: (key) => `${featureId}.${key}`,
  cases,
  featureId,
});

/**
 * Formats one case as a single line, such as
 * `Given … / When … / Then … / And …`.
 *
 * Test names and coverage reports both use it, so they always match.
 */
export const formatSpecCase = ({ given, when, yields }: SpecCase): string => {
  const yieldsList = typeof yields === "string" ? [yields] : yields;
  return [
    ...(given === undefined ? [] : [`Given ${given}`]),
    `When ${when}`,
    ...yieldsList.map((y, i) => `${i === 0 ? "Then" : "And"} ${y}`),
  ].join(" / ");
};
