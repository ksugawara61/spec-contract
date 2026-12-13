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

/**
 * One step of a scenario: an action and what it yields.
 *
 * An end-to-end scenario is a chain of these, run in order on one page.
 */
export type ScenarioStep = {
  /** The action. One per step. */
  when: string;
  /** The observable outcome (Gherkin's Then). Use an array for several outcomes. */
  yields: string | readonly string[];
};

export type ScenarioDefinition = {
  /** What the scenario is about, in one line. It names the test and shows in the logs. */
  description: string;
  /** Where the scenario starts. Required: a scenario always starts somewhere. */
  given: string;
  /** The steps, in order. At least one. */
  steps: readonly [ScenarioStep, ...ScenarioStep[]];
};

export type Scenario<
  ScenarioId extends string,
  Definition extends ScenarioDefinition,
> = Definition & { scenarioId: ScenarioId };

/**
 * Declares one end-to-end scenario: a starting point and a chain of
 * When / Then steps, such as a user's journey through several pages.
 *
 * Like `defineSpec`, every sentence keeps its literal type, and
 * `scenarioTest` (`spec-contract/playwright`) requires the test to repeat
 * them in the same order.
 */
export const defineScenario = <
  ScenarioId extends string,
  const Definition extends ScenarioDefinition,
>(
  scenarioId: ScenarioId,
  definition: Definition,
): Scenario<ScenarioId, Definition> => ({ ...definition, scenarioId });

/** Formats one step as `When … / Then … / And …`. */
export const formatScenarioStep = ({ when, yields }: ScenarioStep): string =>
  formatSpecCase({ when, yields });
